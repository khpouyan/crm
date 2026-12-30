import { NextResponse } from "next/server";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { prisma } from "@/lib/core/prisma";
import {
  extractTokenUsage,
  getAiClientForProvider,
  transcribePersianAudioWithUsage,
} from "@/lib/ai/client";
import {
  recordAiUsageAndChargeClinic,
  resolveClinicAiModels,
} from "@/lib/ai/billing";
import { getUsdToTomanRate } from "@/lib/integrations/exchange-rate";
import {
  getClinicWalletBalance,
  roundToman,
} from "@/lib/domain/billing/clinic-wallet";
import { executeClinicTool, type DraftAction } from "@/lib/ai/clinic-tools";
import {
  AI_DOMAIN_PACKS,
  buildClinicSystemPrompt,
  getToolsForDomains,
  normalizeDomainList,
  parseClinicAiConfig,
  resolveEffectiveDomains,
  type AiDomainKey,
} from "@/lib/ai/domain-packs";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ClientHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

interface SttUsagePayload {
  modelId: string;
  modelTitle: string;
  pricingUnit: "PER_1M_TOKENS" | "PER_MINUTE";
  audioSeconds: number;
  promptTokens: number;
  uncachedPromptTokens: number;
  cachedPromptTokens: number;
  completionTokens: number;
  totalTokens: number;
  chargedAmountToman: number;
}

function sanitizeHistory(
  raw: unknown,
  maxMessages = 6
): ChatCompletionMessageParam[] {
  if (!Array.isArray(raw)) return [];
  const limit = Math.min(12, Math.max(2, Math.round(maxMessages)));
  return raw
    .filter(
      (item): item is ClientHistoryMessage =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as ClientHistoryMessage).role === "user" ||
          (item as ClientHistoryMessage).role === "assistant") &&
        typeof (item as ClientHistoryMessage).content === "string" &&
        (item as ClientHistoryMessage).content.trim().length > 0
    )
    .slice(-limit)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 2000),
    }));
}

function parseDomainsParam(raw: unknown): AiDomainKey[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return normalizeDomainList(raw);
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        return normalizeDomainList(JSON.parse(trimmed));
      } catch {
        return [];
      }
    }
    return normalizeDomainList(trimmed.split(","));
  }
  return [];
}

function isAbortError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "AbortError" ||
    error.name === "APIUserAbortError" ||
    error.message.toLowerCase().includes("aborted")
  );
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    let userText = "";
    let rawHistoryParsed: unknown = [];
    let transcribeOnly = false;
    let audioFile: File | null = null;
    let requestedLlmModelId: string | null = null;
    let requestedSttModelId: string | null = null;
    let clientAudioDurationSec: number | undefined;
    let selectedDomains: AiDomainKey[] = [];
    let previousDomains: AiDomainKey[] = [];
    let domainHint: AiDomainKey[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audio = formData.get("audio");
      const textOverride = formData.get("text");
      const rawHistory = formData.get("history");
      const mode = formData.get("mode");
      const rawLlmId = formData.get("llmModelId");
      const rawSttId = formData.get("sttModelId");
      const rawAudioDuration = formData.get("audioDurationSeconds");

      transcribeOnly = mode === "transcribe_only";

      if (typeof rawLlmId === "string" && rawLlmId.trim()) {
        requestedLlmModelId = rawLlmId.trim();
      }
      if (typeof rawSttId === "string" && rawSttId.trim()) {
        requestedSttModelId = rawSttId.trim();
      }
      if (typeof rawAudioDuration === "string") {
        const parsedDur = Number(rawAudioDuration);
        if (Number.isFinite(parsedDur) && parsedDur > 0 && parsedDur <= 3600) {
          clientAudioDurationSec = parsedDur;
        }
      }

      selectedDomains = parseDomainsParam(formData.get("selectedDomains"));
      previousDomains = parseDomainsParam(formData.get("previousDomains"));
      domainHint = parseDomainsParam(formData.get("domainHint"));

      if (typeof rawHistory === "string" && rawHistory.trim()) {
        try {
          rawHistoryParsed = JSON.parse(rawHistory);
        } catch {
          rawHistoryParsed = [];
        }
      }

      if (audio instanceof File && audio.size > 0) {
        audioFile = audio;
      } else if (typeof textOverride === "string") {
        userText = textOverride.trim();
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as {
        text?: string;
        history?: unknown;
        llmModelId?: string;
        sttModelId?: string;
        selectedDomains?: unknown;
        previousDomains?: unknown;
        domainHint?: unknown;
      };
      userText = body.text?.trim() || "";
      rawHistoryParsed = body.history;
      requestedLlmModelId =
        typeof body.llmModelId === "string" && body.llmModelId.trim()
          ? body.llmModelId.trim()
          : null;
      requestedSttModelId =
        typeof body.sttModelId === "string" && body.sttModelId.trim()
          ? body.sttModelId.trim()
          : null;
      selectedDomains = parseDomainsParam(body.selectedDomains);
      previousDomains = parseDomainsParam(body.previousDomains);
      domainHint = parseDomainsParam(body.domainHint);
    }

    if (req.signal.aborted) {
      return NextResponse.json({ aborted: true }, { status: 499 });
    }

    const [walletBalance, resolvedModels, rateSnap, clinicRow] =
      await Promise.all([
        getClinicWalletBalance(ctx.clinicId),
        resolveClinicAiModels(ctx.clinicId, {
          llmModelId: requestedLlmModelId,
          sttModelId: requestedSttModelId,
        }),
        getUsdToTomanRate(),
        prisma.clinic.findUnique({
          where: { id: ctx.clinicId },
          select: { aiConfig: true },
        }),
      ]);

    const aiConfig = parseClinicAiConfig(clinicRow?.aiConfig);
    const history = sanitizeHistory(
      rawHistoryParsed,
      aiConfig.maxHistoryMessages
    );

    if (walletBalance <= 0) {
      return NextResponse.json(
        {
          error:
            "موجودی کیف پول واحد کلینیک کافی نیست. لطفاً برای استفاده از دستیار هوشمند، کیف پول را شارژ کنید.",
          insufficientBalance: true,
          walletBalance,
        },
        { status: 402 }
      );
    }

    // اگر در حالت دستیِ اجباری برای چت متنی هیچ بخشی انتخاب نشده بود، قبل از تماس با API و صرف هزینه برگرد
    if (
      !transcribeOnly &&
      !audioFile &&
      aiConfig.optimizationMode === "MANUAL" &&
      aiConfig.requireDomainSelection &&
      selectedDomains.length === 0 &&
      domainHint.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "لطفاً ابتدا حداقل یک بخش (گزارش‌ها، پرونده، فاکتور یا انبار) را از نوار بالای کادر متن انتخاب کنید.",
          requiresDomainSelection: true,
          walletBalance,
        },
        { status: 400 }
      );
    }

    const usedLlmModel = resolvedModels.llmModel;
    const usedSttModel = resolvedModels.sttModel;
    let latestBalance = walletBalance;
    let sttUsageSummary: SttUsagePayload | null = null;

    // بررسی آماده بودن کلاینت تحلیلی پیش از هزینه تبدیل صدا در حالت فرمان مستقیم
    const llmClient = transcribeOnly
      ? null
      : getAiClientForProvider(usedLlmModel.aiProvider);

    if (audioFile) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const [
        services,
        staff,
        todayAppointments,
        products,
        terminals,
        creditProviders,
      ] = await Promise.all([
        prisma.service.findMany({
          where: { clinicId: ctx.clinicId },
          select: { title: true },
          take: 10,
        }),
        prisma.clinicUser.findMany({
          where: { clinicId: ctx.clinicId, isActive: true, deletedAt: null },
          select: { user: { select: { fullName: true } } },
          take: 8,
        }),
        prisma.appointment.findMany({
          where: {
            clinicId: ctx.clinicId,
            date: { gte: todayStart, lte: todayEnd },
          },
          select: {
            client: {
              select: {
                fullName: true,
                user: { select: { fullName: true } },
              },
            },
          },
          take: 10,
        }),
        prisma.clinicProduct.findMany({
          where: { clinicId: ctx.clinicId },
          select: { name: true },
          take: 15,
        }),
        prisma.paymentTerminal.findMany({
          where: { clinicId: ctx.clinicId, isActive: true },
          select: { name: true, bankAccount: { select: { bankName: true } } },
          take: 4,
        }),
        prisma.clinicCreditProvider.findMany({
          where: { clinicId: ctx.clinicId, isActive: true },
          select: { title: true },
          take: 4,
        }),
      ]);

      if (req.signal.aborted) {
        return NextResponse.json(
          { aborted: true, walletBalance: latestBalance },
          { status: 499 }
        );
      }

      const hintTokens = [
        ...services.map((s) => s.title),
        ...products.map((p) => p.name),
        ...staff.map((st) => st.user.fullName).filter(Boolean),
        ...todayAppointments
          .map((a) => a.client.fullName || a.client.user.fullName)
          .filter(Boolean),
        ...terminals.flatMap((t) => [t.name, t.bankAccount.bankName]),
        ...creditProviders.map((c) => c.title),
      ];

      const hints = Array.from(new Set(hintTokens)).join("، ");
      const sttResult = await transcribePersianAudioWithUsage(audioFile, {
        clinicPromptHints: hints,
        modelKey: usedSttModel.modelKey,
        provider: usedSttModel.aiProvider,
        fallbackDurationSeconds: clientAudioDurationSec,
        signal: req.signal,
      });

      try {
        const sttBilling = await recordAiUsageAndChargeClinic({
          clinicId: ctx.clinicId,
          clinicUserId: ctx.clinicUserId,
          model: usedSttModel,
          mode: transcribeOnly ? "transcribe_only" : "voice_chat_stt",
          promptTokens: sttResult.promptTokens,
          cachedPromptTokens: sttResult.cachedPromptTokens,
          completionTokens: sttResult.completionTokens,
          audioSeconds: sttResult.durationSeconds,
          wasAborted: req.signal.aborted,
          usdToTomanRate: rateSnap.effectiveRate,
          metadata: { transcriptLength: sttResult.text.length },
        });
        latestBalance = sttBilling.balanceAfter;

        const sttUncached = Math.max(
          0,
          sttResult.promptTokens - sttResult.cachedPromptTokens
        );
        const sttTotalTokens =
          sttResult.totalTokens > 0
            ? sttResult.totalTokens
            : sttResult.promptTokens + sttResult.completionTokens;

        sttUsageSummary = {
          modelId: usedSttModel.id,
          modelTitle: usedSttModel.title,
          pricingUnit: usedSttModel.pricingUnit,
          audioSeconds: Math.round(sttResult.durationSeconds * 10) / 10,
          promptTokens: sttResult.promptTokens,
          uncachedPromptTokens: sttUncached,
          cachedPromptTokens: sttResult.cachedPromptTokens,
          completionTokens: sttResult.completionTokens,
          totalTokens: sttTotalTokens,
          chargedAmountToman: sttBilling.cost.chargedAmountToman,
        };
      } catch (billingErr) {
        console.error("AI STT Billing Record Error:", billingErr);
      }

      userText = sttResult.text;
    }

    if (req.signal.aborted) {
      return NextResponse.json(
        { aborted: true, walletBalance: latestBalance },
        { status: 499 }
      );
    }

    if (!userText) {
      return NextResponse.json(
        {
          error: "متن یا فایل صوتی معتبری دریافت نشد.",
          walletBalance: latestBalance,
        },
        { status: 400 }
      );
    }

    if (transcribeOnly) {
      return NextResponse.json({
        success: true,
        transcript: userText,
        transcribeOnly: true,
        walletBalance: latestBalance,
        usedSttModelId: usedSttModel.id,
        usage: {
          totalChargedToman: sttUsageSummary?.chargedAmountToman ?? 0,
          stt: sttUsageSummary,
          llm: null,
        },
      });
    }

    // تصمیم‌گیری درباره پکیج‌های دامنه فعال بر اساس تنظیمات کلینیک + انتخاب دستی + روتر هوشمند
    const routing = resolveEffectiveDomains({
      config: aiConfig,
      userText,
      selectedDomains,
      previousDomains,
      domainHint,
    });

    if (routing.needsManualSelection) {
      return NextResponse.json(
        {
          error:
            "لطفاً ابتدا حداقل یک بخش (گزارش‌ها، پرونده، فاکتور یا انبار) را از نوار بالای کادر متن انتخاب کنید.",
          requiresDomainSelection: true,
          transcript: userText,
          walletBalance: latestBalance,
          usage: {
            totalChargedToman: sttUsageSummary?.chargedAmountToman ?? 0,
            stt: sttUsageSummary,
            llm: null,
          },
        },
        { status: 400 }
      );
    }

    let activeDomains: AiDomainKey[] = [...routing.domains];
    const fallbackLoadedDomains: AiDomainKey[] = [];

    const todayFa = new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "full",
      timeZone: "Asia/Tehran",
    }).format(new Date());

    const systemPrompt = buildClinicSystemPrompt({
      clinicName: ctx.clinic.name,
      todayFa,
      staffName: ctx.fullName || "پرسنل",
      staffRoleLabel: ctx.clinicUser.isOwner
        ? "مدیر کلینیک"
        : ctx.clinicUser.jobTitle,
      domains: activeDomains,
      allowAutoFallback: routing.includeFallbackMetaTool,
      strictManualMode: routing.strictManualMode,
    });

    let activeTools = getToolsForDomains(activeDomains, {
      includeFallbackMetaTool: routing.includeFallbackMetaTool,
    });

    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...history,
      { role: "user", content: userText },
    ];

    let draftAction: DraftAction | undefined;
    let finalReply = "";
    let llmPromptTokens = 0;
    let llmCachedPromptTokens = 0;
    let llmCompletionTokens = 0;
    let llmSteps = 0;
    let llmChargedToman = 0;
    let llmUsageRecorded = false;
    const executedTools: string[] = [];

    const flushLlmBilling = async (wasAborted: boolean) => {
      if (
        llmUsageRecorded ||
        (llmPromptTokens === 0 && llmCompletionTokens === 0)
      ) {
        return;
      }
      llmUsageRecorded = true;
      try {
        const llmBilling = await recordAiUsageAndChargeClinic({
          clinicId: ctx.clinicId,
          clinicUserId: ctx.clinicUserId,
          model: usedLlmModel,
          mode: "chat",
          promptTokens: llmPromptTokens,
          cachedPromptTokens: llmCachedPromptTokens,
          completionTokens: llmCompletionTokens,
          wasAborted,
          usdToTomanRate: rateSnap.effectiveRate,
          metadata: {
            steps: llmSteps,
            tools: executedTools,
            viaVoice: Boolean(sttUsageSummary),
            optimizationMode: aiConfig.optimizationMode,
            routingSource: routing.source,
            activeDomains,
            fallbackLoadedDomains,
          },
        });
        latestBalance = llmBilling.balanceAfter;
        llmChargedToman = llmBilling.cost.chargedAmountToman;
      } catch (billingErr) {
        console.error("AI LLM Billing Record Error:", billingErr);
      }
    };

    try {
      for (let step = 0; step < 5; step++) {
        if (req.signal.aborted) {
          await flushLlmBilling(true);
          return NextResponse.json(
            { aborted: true, walletBalance: latestBalance },
            { status: 499 }
          );
        }

        const completion = await llmClient!.chat.completions.create(
          {
            model: usedLlmModel.modelKey,
            messages,
            ...(activeTools.length > 0
              ? { tools: activeTools, tool_choice: "auto" as const }
              : {}),
            temperature: 0.2,
          },
          { signal: req.signal }
        );

        llmSteps += 1;
        const stepUsage = extractTokenUsage(completion.usage);
        llmPromptTokens += stepUsage.promptTokens;
        llmCachedPromptTokens += stepUsage.cachedPromptTokens;
        llmCompletionTokens += stepUsage.completionTokens;

        const assistantMessage = completion.choices[0]?.message;
        if (!assistantMessage) break;

        if (
          !assistantMessage.tool_calls ||
          assistantMessage.tool_calls.length === 0
        ) {
          finalReply = assistantMessage.content || "";
          break;
        }

        messages.push(assistantMessage);

        for (const toolCall of assistantMessage.tool_calls) {
          if (req.signal.aborted) {
            await flushLlmBilling(true);
            return NextResponse.json(
              { aborted: true, walletBalance: latestBalance },
              { status: 499 }
            );
          }
          if (toolCall.type !== "function") continue;
          executedTools.push(toolCall.function.name);

          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(toolCall.function.arguments || "{}");
          } catch {
            parsedArgs = {};
          }

          // ابزار شبکه ایمنی: بارگذاری پویا و بدون شکستن کش پیشوند System Prompt
          if (toolCall.function.name === "load_domain_tools") {
            const requested = normalizeDomainList(parsedArgs.domains);
            const newlyAdded = requested.filter(
              (d) => !activeDomains.includes(d)
            );
            if (newlyAdded.length > 0) {
              activeDomains = normalizeDomainList([
                ...activeDomains,
                ...newlyAdded,
              ]);
              for (const d of newlyAdded) {
                if (!fallbackLoadedDomains.includes(d)) {
                  fallbackLoadedDomains.push(d);
                }
              }
              activeTools = getToolsForDomains(activeDomains, {
                includeFallbackMetaTool: routing.includeFallbackMetaTool,
              });
            }

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify({
                status: "DOMAINS_LOADED",
                activeDomains,
                newlyAdded,
                rules: newlyAdded
                  .map((d) => AI_DOMAIN_PACKS[d].promptRules)
                  .join("\n"),
                instruction:
                  "ابزارهای بخش‌های درخواستی اکنون فعال شدند. بلافاصله ابزار مناسب را برای انجام درخواست کاربر فراخوانی کن.",
              }),
            });
            continue;
          }

          const result = await executeClinicTool(
            toolCall.function.name,
            parsedArgs,
            {
              clinicId: ctx.clinicId,
              clinicUserId: ctx.clinicUserId,
              clinicUser: ctx.clinicUser,
            }
          );

          if (result.draftAction) {
            draftAction = result.draftAction;
          }

          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: JSON.stringify(result.data),
          });
        }
      }
    } catch (loopError) {
      await flushLlmBilling(req.signal.aborted || isAbortError(loopError));
      throw loopError;
    }

    await flushLlmBilling(req.signal.aborted);

    const llmTotalTokens = llmPromptTokens + llmCompletionTokens;
    const totalChargedToman = roundToman(
      (sttUsageSummary?.chargedAmountToman ?? 0) + llmChargedToman
    );

    return NextResponse.json({
      success: true,
      transcript: userText,
      reply: finalReply || "درخواست پردازش شد.",
      draftAction: draftAction ?? null,
      walletBalance: latestBalance,
      usedLlmModelId: usedLlmModel.id,
      usedSttModelId: usedSttModel.id,
      activeDomains,
      routingSource: routing.source,
      optimizationMode: aiConfig.optimizationMode,
      fallbackLoadedDomains,
      usage: {
        totalChargedToman,
        llm:
          llmUsageRecorded || llmTotalTokens > 0
            ? {
                modelId: usedLlmModel.id,
                modelTitle: usedLlmModel.title,
                promptTokens: llmPromptTokens,
                cachedPromptTokens: llmCachedPromptTokens,
                uncachedPromptTokens: Math.max(
                  0,
                  llmPromptTokens - llmCachedPromptTokens
                ),
                completionTokens: llmCompletionTokens,
                totalTokens: llmTotalTokens,
                steps: llmSteps,
                chargedAmountToman: llmChargedToman,
              }
            : null,
        stt: sttUsageSummary,
      },
    });
  } catch (error) {
    if (req.signal.aborted || isAbortError(error)) {
      return NextResponse.json({ aborted: true }, { status: 499 });
    }
    console.error("AI Assistant Error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "خطا در ارتباط با دستیار هوشمند",
      },
      { status: 500 }
    );
  }
}
