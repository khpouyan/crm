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
import {
  CLINIC_INTERNAL_TOOLS,
  executeClinicTool,
  type DraftAction,
} from "@/lib/ai/clinic-tools";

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

function sanitizeHistory(raw: unknown): ChatCompletionMessageParam[] {
  if (!Array.isArray(raw)) return [];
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
    .slice(-10)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 2000),
    }));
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
    let history: ChatCompletionMessageParam[] = [];
    let transcribeOnly = false;
    let audioFile: File | null = null;
    let requestedLlmModelId: string | null = null;
    let requestedSttModelId: string | null = null;
    let clientAudioDurationSec: number | undefined;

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

      if (typeof rawHistory === "string" && rawHistory.trim()) {
        try {
          history = sanitizeHistory(JSON.parse(rawHistory));
        } catch {
          history = [];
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
      };
      userText = body.text?.trim() || "";
      history = sanitizeHistory(body.history);
      requestedLlmModelId =
        typeof body.llmModelId === "string" && body.llmModelId.trim()
          ? body.llmModelId.trim()
          : null;
      requestedSttModelId =
        typeof body.sttModelId === "string" && body.sttModelId.trim()
          ? body.sttModelId.trim()
          : null;
    }

    if (req.signal.aborted) {
      return NextResponse.json({ aborted: true }, { status: 499 });
    }

    const [walletBalance, resolvedModels, rateSnap] = await Promise.all([
      getClinicWalletBalance(ctx.clinicId),
      resolveClinicAiModels(ctx.clinicId, {
        llmModelId: requestedLlmModelId,
        sttModelId: requestedSttModelId,
      }),
      getUsdToTomanRate(),
    ]);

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

    const todayFa = new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "full",
      timeZone: "Asia/Tehran",
    }).format(new Date());

    const systemPrompt = `تو دستیار هوشمند داخلی کلینیک «${ctx.clinic.name}» هستی.
امروز: ${todayFa}
کاربر فعلی: ${ctx.fullName || "پرسنل"} (${ctx.clinicUser.isOwner ? "مدیر کلینیک" : ctx.clinicUser.jobTitle})
قوانین:
- پاسخ‌ها را کوتاه، دقیق، حرفه‌ای و به زبان فارسی روان بنویس.
- مبالغ را با جداکننده سه‌رقمی و واحد «تومان» نمایش بده.
- ورودی ممکن است از تبدیل صدا به متن آمده باشد و غلط املایی جزئی در اسامی مراجعین، خدمات یا کالاها داشته باشد؛ ابزارها جستجوی فازی دارند.
- در مکالمه فارسی کلینیک، وقتی کاربر می‌گوید «۵۰۰ تومن» یا «۱۰۰ تومن» یا «۱۸۰۰»، منظورش «۵۰۰ هزار تومان (500000)»، «۱۰۰ هزار تومان (100000)» و «۱ میلیون و ۸۰۰ هزار تومان (1800000)» است. مبالغ را همیشه به تومان کامل (مثلا 500000) به ابزار بفرست.
- درباره ثبت خدمت و فاکتور (prepare_create_service):
  1. همیشه خدمات انجام‌شده را در آرایه services بفرست (برای یک خدمت آرایه ۱ عضوی و اگر مراجع هم‌زمان دو یا چند خدمت/زیرسرویس انجام داد، همه آن‌ها را در همین آرایه services بفرست تا یکجا در یک فاکتور ثبت شوند).
  2. مصرفی‌های دیفالت هر خدمت اصلی و هر زیرسرویس به صورت خودکار توسط سیستم اضافه و از انبار کسر می‌شوند؛ پس آن‌ها را در extraConsumables نگذار.
  3. فقط اگر کاربر صراحتا کالای مصرفی اضافی گفت (مثلا «یک سرنگ ژل اضافه هم زدیم» یا «۲ عدد گاز استریل هم مصرف شد»)، آن را در extraConsumables همان خدمت یا در extraConsumables کلی بفرست.
  4. اگر کاربر پرداخت ترکیبی گفت (مثلا ۵۰۰ نقد، ۱۰۰ کارتخوان ملت و بقیه با اسنپ‌پی)، همه را در آرایه payments بفرست و برای بخش «بقیه» مقدار isRemainder: true بگذار. اگر قیمت کل سرویس را نگفت، customPrice را خالی بگذار تا قیمت پیش‌فرض سرویس از دیتابیس خوانده شود.
  5. در پاسخ متنی پس از ساخت پیش‌نویس، خلاصه خدمات، مصرفی‌های دیفالت/اضافی لحاظ‌شده و مبلغ کل را خیلی کوتاه گزارش بده.
- درباره ثبت پرونده (prepare_create_client):
  1. هرگز مقدار nickname را از خودت حدس نزن یا پر نکن؛ فقط وقتی کاربر صراحتا گفته باشد ارسال کن.
  2. اگر ابزار status: "NEEDS_NICKNAME" برگرداند، فقط در یک جمله کوتاه اسم مستعار مراجع جدید را بپرس و هیچ سوال دیگری درباره شماره، کد ملی، تاریخ تولد، جنسیت، معرف یا توضیحات نپرس.
  3. به محض اینکه کاربر اسم مستعار را گفت، بلافاصله دوباره prepare_create_client را با حفظ تمام اطلاعات قبلی از تاریخچه گفتگو + nickname جدید صدا بزن.
- درباره انبار کالا:
  1. برای استعلام موجودی یک کالا از search_inventory_products و برای کالاهای تمام‌شده یا رو به اتمام از get_low_stock_products (با filter مناسب) استفاده کن.
  2. برای گزارش هزینه مصرفی، فروش ناخالص و سود فروش کالاها از get_inventory_sales_report و برای گزارش مصرف کالا در خدمات مراجعین از get_inventory_service_usage استفاده کن.
  3. برای تعریف یا ویرایش کالا از prepare_create_product، برای شارژ/ورود کالا از prepare_stock_in و برای کسر/خروج دستی از prepare_stock_out استفاده کن.
  4. در prepare_stock_in قیمت خرید (purchasePrice) قیمت هر واحد یا هر بسته است، نه جمع کل؛ اگر کاربر جمع کل فاکتور خرید را گفت (مثلا «۵ جعبه خریدم کلاً ۱۵ میلیون»)، قبل از ارسال به ابزار بر تعداد تقسیم کن (3000000). اگر کاربر قیمت خرید نگفت، آن را خالی بگذار تا در کارت تایید پر شود.
  5. اگر prepare_create_product وضعیت ALREADY_EXISTS برگرداند، بپرس آیا قصد شارژ موجودی دارد یا ویرایش مشخصات کالا.
- مهم: هرگاه تمام اطلاعات لازم برای ثبت پرونده یا ثبت خدمت/فاکتور یا عملیات انبار در پیام فعلی یا تاریخچه گفتگو وجود داشت، دیگر سوال متنی برای تایید نپرس و بلافاصله ابزار prepare_* را فراخوانی کن تا کارت تایید نهایی نمایش داده شود.`;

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
          },
        });
        latestBalance = llmBilling.balanceAfter;
        llmChargedToman = llmBilling.cost.chargedAmountToman;
      } catch (billingErr) {
        console.error("AI LLM Billing Record Error:", billingErr);
      }
    };

    try {
      for (let step = 0; step < 4; step++) {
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
            tools: CLINIC_INTERNAL_TOOLS,
            tool_choice: "auto",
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
