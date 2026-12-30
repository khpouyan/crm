// lib/ai/billing.ts
import {
  AiModelKind,
  AiPricingUnit,
  AiProviderAdapter,
  ClinicWalletCategory,
  type PlatformAiModel,
  type PlatformAiProvider,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getUsdToTomanRate } from "@/lib/integrations/exchange-rate";
import {
  deductClinicWallet,
  roundToman,
} from "@/lib/domain/billing/clinic-wallet";

export type PlatformAiModelWithProvider = PlatformAiModel & {
  aiProvider: PlatformAiProvider | null;
};

export const DEFAULT_PLATFORM_AI_PROVIDERS: Array<{
  key: string;
  title: string;
  adapterType: AiProviderAdapter;
  baseUrl: string | null;
  apiKeyEnvName: string;
  defaultHeaders: Prisma.InputJsonValue;
  commissionPercent: number;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  notes: string;
}> = [
  {
    key: "LIARA",
    title: "لیارا (Liara AI)",
    adapterType: AiProviderAdapter.OPENAI_COMPATIBLE,
    baseUrl: null, // از LIARA_AI_BASE_URL یا مقدار ثبت‌شده در پنل ادمین می‌خواند
    apiKeyEnvName: "LIARA_API_KEY",
    defaultHeaders: {},
    commissionPercent: 25,
    isActive: true,
    isDefault: true,
    sortOrder: 1,
    notes: "کمیسیون فعلی لیارا روی قیمت دلاری مدل‌ها (قابل ویرایش در پنل ادمین)",
  },
  {
    key: "OPENAI",
    title: "OpenAI Direct",
    adapterType: AiProviderAdapter.OPENAI_COMPATIBLE,
    baseUrl: "https://api.openai.com/v1",
    apiKeyEnvName: "OPENAI_API_KEY",
    defaultHeaders: {},
    commissionPercent: 0,
    isActive: false,
    isDefault: false,
    sortOrder: 2,
    notes: "اتصال مستقیم به API رسمی OpenAI بدون کمیسیون واسط",
  },
  {
    key: "OPENROUTER",
    title: "OpenRouter",
    adapterType: AiProviderAdapter.OPENAI_COMPATIBLE,
    baseUrl: "https://openrouter.ai/api/v1",
    apiKeyEnvName: "OPENROUTER_API_KEY",
    defaultHeaders: {},
    commissionPercent: 0,
    isActive: false,
    isDefault: false,
    sortOrder: 3,
    notes: "مناسب دسترسی هم‌زمان به مدل‌های مختلف با یک کلید API",
  },
];

// مقادیر اولیه صرفاً برای شروع هستند و باید از صفحه ادمین با تعرفه دقیق بررسی/ویرایش شوند
export const DEFAULT_PLATFORM_AI_MODELS: Array<{
  provider: string;
  modelKey: string;
  title: string;
  kind: AiModelKind;
  pricingUnit: AiPricingUnit;
  inputPriceUsd: number;
  cachedInputPriceUsd: number;
  outputPriceUsd: number;
  markupPercent: number;
  isDefault: boolean;
  sortOrder: number;
  description: string;
}> = [
  {
    provider: "LIARA",
    modelKey: "openai/gpt-4o-mini",
    title: "GPT-4o Mini (اقتصادی و سریع)",
    kind: AiModelKind.LLM,
    pricingUnit: AiPricingUnit.PER_1M_TOKENS,
    inputPriceUsd: 0.15,
    cachedInputPriceUsd: 0.075,
    outputPriceUsd: 0.6,
    markupPercent: 35,
    isDefault: true,
    sortOrder: 1,
    description: "مدل پیشنهادی اولیه — تعرفه دلاری را از پنل ادمین بررسی کنید",
  },
  {
    provider: "LIARA",
    modelKey: "openai/whisper-large-v3",
    title: "Whisper Large v3 (صوتی دقیق فارسی)",
    kind: AiModelKind.STT,
    pricingUnit: AiPricingUnit.PER_MINUTE,
    inputPriceUsd: 0.006,
    cachedInputPriceUsd: 0,
    outputPriceUsd: 0,
    markupPercent: 35,
    isDefault: true,
    sortOrder: 1,
    description: "مدل تبدیل گفتار به متن فارسی — تعرفه را از پنل ادمین بررسی کنید",
  },
];

let catalogCheckedOnce = false;

/**
 * ایجاد اولیه پروایدرها و مدل‌های پایه و اتصال مدل‌های بدون providerId به پروایدر منطبق
 */
export async function ensureDefaultAiCatalog(): Promise<void> {
  if (catalogCheckedOnce) return;

  const providerCount = await prisma.platformAiProvider.count();
  if (providerCount === 0) {
    await prisma.platformAiProvider.createMany({
      data: DEFAULT_PLATFORM_AI_PROVIDERS,
      skipDuplicates: true,
    });
  }

  const providers = await prisma.platformAiProvider.findMany({
    select: { id: true, key: true },
  });
  const providerIdByKey = new Map(
    providers.map((p) => [p.key.toUpperCase(), p.id])
  );

  const modelCount = await prisma.platformAiModel.count();
  if (modelCount === 0) {
    await prisma.platformAiModel.createMany({
      data: DEFAULT_PLATFORM_AI_MODELS.map((m) => ({
        ...m,
        providerId: providerIdByKey.get(m.provider.toUpperCase()) ?? null,
        isActive: true,
      })),
      skipDuplicates: true,
    });
  } else {
    // همگام‌سازی مدل‌های قدیمی که قبل از ایجاد جدول پروایدرها ثبت شده بودند
    const orphanModels = await prisma.platformAiModel.findMany({
      where: { providerId: null },
      select: { id: true, provider: true },
    });
    for (const m of orphanModels) {
      const targetId =
        providerIdByKey.get((m.provider || "LIARA").toUpperCase()) ??
        providerIdByKey.get("LIARA");
      if (targetId) {
        await prisma.platformAiModel.update({
          where: { id: m.id },
          data: { providerId: targetId },
        });
      }
    }
  }

  catalogCheckedOnce = true;
}

export async function ensureDefaultAiModels(): Promise<void> {
  return ensureDefaultAiCatalog();
}

export async function listActiveAiModels(): Promise<PlatformAiModelWithProvider[]> {
  await ensureDefaultAiCatalog();
  return prisma.platformAiModel.findMany({
    where: { isActive: true },
    include: { aiProvider: true },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
  });
}

/**
 * انتخاب مدل تحلیلی (LLM) و صوتی (STT) موثر کلینیک به همراه پروایدر هر کدام
 */
export async function resolveClinicAiModels(
  clinicId: string,
  overrides?: { llmModelId?: string | null; sttModelId?: string | null }
): Promise<{
  llmModel: PlatformAiModelWithProvider;
  sttModel: PlatformAiModelWithProvider;
  allActiveModels: PlatformAiModelWithProvider[];
}> {
  await ensureDefaultAiCatalog();

  const [clinic, activeModels] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: clinicId },
      select: {
        preferredLlmModelId: true,
        preferredSttModelId: true,
      },
    }),
    prisma.platformAiModel.findMany({
      where: {
        isActive: true,
        OR: [{ aiProvider: null }, { aiProvider: { isActive: true } }],
      },
      include: { aiProvider: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const llmModels = activeModels.filter((m) => m.kind === AiModelKind.LLM);
  const sttModels = activeModels.filter((m) => m.kind === AiModelKind.STT);

  const llmTargetId = overrides?.llmModelId ?? clinic?.preferredLlmModelId;
  const sttTargetId = overrides?.sttModelId ?? clinic?.preferredSttModelId;

  const llmModel =
    llmModels.find((m) => m.id === llmTargetId) ||
    llmModels.find((m) => m.isDefault) ||
    llmModels[0];

  const sttModel =
    sttModels.find((m) => m.id === sttTargetId) ||
    sttModels.find((m) => m.isDefault) ||
    sttModels[0];

  if (!llmModel || !sttModel) {
    throw new Error(
      "مدل فعال صوتی یا تحلیلی (با پروایدر فعال) در پنل مدیریت تعریف نشده است."
    );
  }

  return { llmModel, sttModel, allActiveModels: activeModels };
}

export interface AiCostCalculation {
  usdToTomanRate: number;
  uncachedPromptTokens: number;
  cachedPromptTokens: number;
  baseModelCostUsd: number;
  providerCommissionPercent: number;
  providerCommissionUsd: number;
  providerCostUsd: number;
  providerCostToman: number;
  chargedAmountToman: number;
}

function roundUsd6(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 1_000_000) / 1_000_000;
}

/**
 * محاسبه دقیق هزینه خام مدل (با تفکیک توکن کش)، کمیسیون پروایدر (مثل ۲۵٪ لیارا) و حاشیه سود پلتفرم
 */
export function calculateAiUsageCost(params: {
  model: Pick<
    PlatformAiModel,
    | "pricingUnit"
    | "inputPriceUsd"
    | "cachedInputPriceUsd"
    | "outputPriceUsd"
    | "commissionOverridePercent"
    | "markupPercent"
  >;
  providerCommissionPercent?: number;
  promptTokens?: number;
  cachedPromptTokens?: number;
  completionTokens?: number;
  audioSeconds?: number;
  usdToTomanRate: number;
}): AiCostCalculation {
  const promptTokens = Math.max(0, Math.round(params.promptTokens || 0));
  const safeCached = Math.min(
    promptTokens,
    Math.max(0, Math.round(params.cachedPromptTokens || 0))
  );
  const uncachedPromptTokens = Math.max(0, promptTokens - safeCached);
  const completionTokens = Math.max(0, Math.round(params.completionTokens || 0));
  const audioSeconds = Math.max(0, Number(params.audioSeconds) || 0);

  let rawBaseUsd = 0;

  if (params.model.pricingUnit === AiPricingUnit.PER_MINUTE) {
    const minutes = audioSeconds / 60;
    rawBaseUsd = minutes * Math.max(0, params.model.inputPriceUsd);
  } else {
    rawBaseUsd =
      (uncachedPromptTokens / 1_000_000) * Math.max(0, params.model.inputPriceUsd) +
      (safeCached / 1_000_000) * Math.max(0, params.model.cachedInputPriceUsd) +
      (completionTokens / 1_000_000) * Math.max(0, params.model.outputPriceUsd);
  }

  const effectiveCommissionPercent = Math.max(
    0,
    params.model.commissionOverridePercent !== null &&
      params.model.commissionOverridePercent !== undefined
      ? params.model.commissionOverridePercent
      : params.providerCommissionPercent ?? 0
  );

  const rawCommissionUsd = rawBaseUsd * (effectiveCommissionPercent / 100);
  const rawProviderTotalUsd = rawBaseUsd + rawCommissionUsd;

  const baseModelCostUsd = roundUsd6(rawBaseUsd);
  const providerCommissionUsd = roundUsd6(rawCommissionUsd);
  const providerCostUsd = roundUsd6(rawProviderTotalUsd);

  const rawProviderCostToman = rawProviderTotalUsd * params.usdToTomanRate;
  const providerCostToman = roundToman(rawProviderCostToman);
  const markupMultiplier = 1 + Math.max(0, params.model.markupPercent) / 100;
  const chargedAmountToman = roundToman(rawProviderCostToman * markupMultiplier);

  return {
    usdToTomanRate: params.usdToTomanRate,
    uncachedPromptTokens,
    cachedPromptTokens: safeCached,
    baseModelCostUsd,
    providerCommissionPercent: effectiveCommissionPercent,
    providerCommissionUsd,
    providerCostUsd,
    providerCostToman,
    chargedAmountToman,
  };
}

/**
 * ثبت لاگ مصرف هوش مصنوعی + اسنپ‌شات پروایدر و کمیسیون + کسر اتمیک از کیف پول واحد کلینیک
 */
export async function recordAiUsageAndChargeClinic(input: {
  clinicId: string;
  clinicUserId?: string | null;
  model: PlatformAiModelWithProvider;
  mode: "chat" | "transcribe_only" | "voice_chat_stt";
  promptTokens?: number;
  cachedPromptTokens?: number;
  completionTokens?: number;
  audioSeconds?: number;
  wasAborted?: boolean;
  metadata?: Prisma.InputJsonValue;
  usdToTomanRate?: number;
}) {
  const rate =
    input.usdToTomanRate && input.usdToTomanRate > 0
      ? input.usdToTomanRate
      : (await getUsdToTomanRate()).effectiveRate;

  const promptTokens = Math.max(0, Math.round(input.promptTokens || 0));
  const cachedPromptTokens = Math.min(
    promptTokens,
    Math.max(0, Math.round(input.cachedPromptTokens || 0))
  );
  const completionTokens = Math.max(0, Math.round(input.completionTokens || 0));
  const totalTokens = promptTokens + completionTokens;
  const audioSeconds =
    Math.round(Math.max(0, input.audioSeconds || 0) * 100) / 100;

  const providerKey = input.model.aiProvider?.key || input.model.provider || "LIARA";
  const cost = calculateAiUsageCost({
    model: input.model,
    providerCommissionPercent: input.model.aiProvider?.commissionPercent ?? 0,
    promptTokens,
    cachedPromptTokens,
    completionTokens,
    audioSeconds,
    usdToTomanRate: rate,
  });

  return prisma.$transaction(async (tx) => {
    const usageLog = await tx.clinicAiUsageLog.create({
      data: {
        clinicId: input.clinicId,
        clinicUserId: input.clinicUserId || null,
        providerId: input.model.aiProvider?.id || input.model.providerId || null,
        providerKey,
        modelId: input.model.id,
        modelKey: input.model.modelKey,
        kind: input.model.kind,
        mode: input.mode,
        promptTokens,
        cachedPromptTokens,
        completionTokens,
        totalTokens,
        audioSeconds,
        usdToTomanRate: cost.usdToTomanRate,
        baseModelCostUsd: cost.baseModelCostUsd,
        providerCommissionPercent: cost.providerCommissionPercent,
        providerCommissionUsd: cost.providerCommissionUsd,
        providerCostUsd: cost.providerCostUsd,
        providerCostToman: cost.providerCostToman,
        chargedAmountToman: cost.chargedAmountToman,
        wasAborted: Boolean(input.wasAborted),
        metadata: input.metadata ?? {},
      },
    });

    const isTokenBasedStt =
      input.model.kind === AiModelKind.STT &&
      (input.model.pricingUnit === AiPricingUnit.PER_1M_TOKENS ||
        totalTokens > 0);

    const txDescription = isTokenBasedStt
      ? `پروایدر: ${providerKey} • ورودی: ${cost.uncachedPromptTokens.toLocaleString("fa-IR")}${cachedPromptTokens > 0 ? ` • کش: ${cachedPromptTokens.toLocaleString("fa-IR")}` : ""} • خروجی: ${completionTokens.toLocaleString("fa-IR")} • مدت صدا: ${audioSeconds} ثانیه • دلار: ${cost.usdToTomanRate.toLocaleString("fa-IR")} ت`
      : input.model.kind === AiModelKind.STT
      ? `پروایدر: ${providerKey} • مدت صدا: ${audioSeconds} ثانیه • نرخ دلار: ${cost.usdToTomanRate.toLocaleString("fa-IR")} تومان`
      : `پروایدر: ${providerKey} • ورودی: ${cost.uncachedPromptTokens.toLocaleString("fa-IR")} • کش: ${cachedPromptTokens.toLocaleString("fa-IR")} • خروجی: ${completionTokens.toLocaleString("fa-IR")} • دلار: ${cost.usdToTomanRate.toLocaleString("fa-IR")} ت`;

    const walletRes = await deductClinicWallet({
      clinicId: input.clinicId,
      amount: cost.chargedAmountToman,
      category: ClinicWalletCategory.AI_ASSISTANT,
      title:
        input.model.kind === AiModelKind.STT
          ? `تبدیل گفتار به متن (${input.model.title})`
          : `پردازش دستیار هوشمند (${input.model.title})`,
      description: txDescription,
      referenceId: usageLog.id,
      allowNegative: true,
      txClient: tx,
    });

    return {
      usageLog,
      cost,
      balanceAfter: walletRes.balanceAfter,
    };
  });
}
