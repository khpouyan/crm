import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import {
  calculateAiUsageCost,
  resolveClinicAiModels,
  type PlatformAiModelWithProvider,
} from "@/lib/ai/billing";
import {
  getDomainPackCatalog,
  parseClinicAiConfig,
} from "@/lib/ai/domain-packs";
import { getUsdToTomanRate } from "@/lib/integrations/exchange-rate";
import {
  getClinicWalletBalance,
  roundToman,
} from "@/lib/domain/billing/clinic-wallet";
import {
  AiAssistantClient,
  type ClinicAiModelOption,
} from "@/components/clinic-dashboard/ai-assistant/ai-assistant-client";

export const dynamic = "force-dynamic";

function mapToClinicModelOption(
  model: PlatformAiModelWithProvider,
  selectedId: string,
  usdToTomanRate: number
): ClinicAiModelOption {
  const effectiveCommissionPercent =
    model.commissionOverridePercent !== null &&
    model.commissionOverridePercent !== undefined
      ? model.commissionOverridePercent
      : model.aiProvider?.commissionPercent ?? 0;

  const multiplier =
    (1 + Math.max(0, effectiveCommissionPercent) / 100) *
    (1 + Math.max(0, model.markupPercent) / 100) *
    usdToTomanRate;

  const isPerMinute = model.pricingUnit === "PER_MINUTE";
  const sample = calculateAiUsageCost({
    model,
    providerCommissionPercent: model.aiProvider?.commissionPercent ?? 0,
    promptTokens: isPerMinute ? 0 : 15_000, // ۱۰ هزار ورودی عادی + ۵ هزار کش
    cachedPromptTokens: isPerMinute ? 0 : 5_000,
    completionTokens: isPerMinute ? 0 : 1_000,
    audioSeconds: isPerMinute ? 60 : 0,
    usdToTomanRate,
  });

  return {
    id: model.id,
    title: model.title,
    kind: model.kind,
    pricingUnit: model.pricingUnit,
    description: model.description,
    isDefault: model.isDefault,
    isSelected: model.id === selectedId,
    inputPriceToman: roundToman(Math.max(0, model.inputPriceUsd) * multiplier),
    cachedInputPriceToman: isPerMinute
      ? 0
      : roundToman(Math.max(0, model.cachedInputPriceUsd) * multiplier),
    outputPriceToman: isPerMinute
      ? 0
      : roundToman(Math.max(0, model.outputPriceUsd) * multiplier),
    sampleCostToman: roundToman(sample.chargedAmountToman),
  };
}

export default async function AiAssistantPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  const [walletBalance, rateSnap, clinicRow] = await Promise.all([
    getClinicWalletBalance(ctx.clinicId),
    getUsdToTomanRate(),
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { aiConfig: true },
    }),
  ]);

  const aiConfig = parseClinicAiConfig(clinicRow?.aiConfig);
  const domainCatalog = getDomainPackCatalog();

  let llmModels: ClinicAiModelOption[] = [];
  let sttModels: ClinicAiModelOption[] = [];
  let selectedLlmModelId = "";
  let selectedSttModelId = "";
  let configError: string | null = null;

  try {
    const resolved = await resolveClinicAiModels(ctx.clinicId);
    selectedLlmModelId = resolved.llmModel.id;
    selectedSttModelId = resolved.sttModel.id;

    llmModels = resolved.allActiveModels
      .filter((m) => m.kind === "LLM")
      .map((m) =>
        mapToClinicModelOption(m, selectedLlmModelId, rateSnap.effectiveRate)
      );

    sttModels = resolved.allActiveModels
      .filter((m) => m.kind === "STT")
      .map((m) =>
        mapToClinicModelOption(m, selectedSttModelId, rateSnap.effectiveRate)
      );
  } catch (err) {
    configError =
      err instanceof Error
        ? err.message
        : "مدل فعال صوتی یا تحلیلی در پنل مدیریت تعریف نشده است.";
  }

  const canPersistModelPreference =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "management.settings");

  return (
    <AiAssistantClient
      clinicName={ctx.clinic.name}
      initialWalletBalance={walletBalance}
      llmModels={llmModels}
      sttModels={sttModels}
      initialSelectedLlmModelId={selectedLlmModelId}
      initialSelectedSttModelId={selectedSttModelId}
      canPersistModelPreference={canPersistModelPreference}
      aiConfig={aiConfig}
      domainCatalog={domainCatalog}
      configError={configError}
    />
  );
}
