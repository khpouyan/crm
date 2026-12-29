// app/admin-dashboard/(dashboard)/ai-models/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";
import { ensureDefaultAiCatalog } from "@/lib/ai/billing";
import { getUsdToTomanRate } from "@/lib/integrations/exchange-rate";
import { roundToman } from "@/lib/domain/billing/clinic-wallet";
import { AiModelsManagementClient } from "@/components/admin-dashboard/ai-models/ai-models-management-client";
import type {
  AdminAiUsageRange,
  AdminAiUsageReportData,
} from "@/components/admin-dashboard/ai-models/ai-usage-report-tab";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "مدل‌ها و پروایدرهای هوش مصنوعی | پنل مدیرکل",
};

function parseRange(raw?: string): AdminAiUsageRange {
  if (raw === "7" || raw === "30" || raw === "90" || raw === "all") {
    return raw;
  }
  return "30";
}

function parseTab(raw?: string): "models" | "providers" | "usage" {
  if (raw === "providers" || raw === "usage") return raw;
  return "models";
}

function getSinceDate(range: AdminAiUsageRange): Date | undefined {
  if (range === "all") return undefined;
  const days = Number(range);
  const tehranOffsetMs = 3.5 * 60 * 60 * 1000;
  const tehranNow = new Date(Date.now() + tehranOffsetMs);
  const startTehranMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate() - (days - 1),
    0,
    0,
    0,
    0
  );
  return new Date(startTehranMs - tehranOffsetMs);
}

function roundUsd6(val: number): number {
  return Math.round((Number(val) || 0) * 1_000_000) / 1_000_000;
}

export default async function AdminAiModelsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; tab?: string }>;
}) {
  const admin = await getCurrentSuperAdmin();
  if (!admin) {
    redirect("/admin-dashboard/login");
  }

  const sp = await searchParams;
  const activeRange = parseRange(sp.days);
  const initialTab = parseTab(sp.tab);
  const sinceDate = getSinceDate(activeRange);
  const dateWhere = sinceDate ? { createdAt: { gte: sinceDate } } : {};

  await ensureDefaultAiCatalog();

  const [
    providers,
    models,
    exchangeRate,
    usageAgg,
    abortedCount,
    usageByClinicRaw,
    usageByModelRaw,
    recentLogsRaw,
  ] = await Promise.all([
    prisma.platformAiProvider.findMany({
      include: { _count: { select: { models: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.platformAiModel.findMany({
      include: {
        aiProvider: {
          select: {
            id: true,
            key: true,
            title: true,
            commissionPercent: true,
            isActive: true,
          },
        },
      },
      orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
    }),
    getUsdToTomanRate(),
    prisma.clinicAiUsageLog.aggregate({
      where: dateWhere,
      _count: { id: true },
      _sum: {
        promptTokens: true,
        cachedPromptTokens: true,
        completionTokens: true,
        totalTokens: true,
        audioSeconds: true,
        baseModelCostUsd: true,
        providerCommissionUsd: true,
        providerCostUsd: true,
        providerCostToman: true,
        chargedAmountToman: true,
      },
    }),
    prisma.clinicAiUsageLog.count({
      where: { ...dateWhere, wasAborted: true },
    }),
    prisma.clinicAiUsageLog.groupBy({
      by: ["clinicId"],
      where: dateWhere,
      _count: { id: true },
      _sum: {
        totalTokens: true,
        audioSeconds: true,
        providerCostUsd: true,
        providerCostToman: true,
        chargedAmountToman: true,
      },
    }),
    prisma.clinicAiUsageLog.groupBy({
      by: ["providerKey", "modelKey", "kind"],
      where: dateWhere,
      _count: { id: true },
      _sum: {
        totalTokens: true,
        cachedPromptTokens: true,
        audioSeconds: true,
        providerCostUsd: true,
        providerCostToman: true,
        chargedAmountToman: true,
      },
    }),
    prisma.clinicAiUsageLog.findMany({
      where: dateWhere,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        clinic: { select: { id: true, name: true } },
        clinicUser: { select: { user: { select: { fullName: true } } } },
        model: { select: { title: true } },
      },
    }),
  ]);

  const clinicIds = usageByClinicRaw.map((r) => r.clinicId);
  const clinicsMeta =
    clinicIds.length > 0
      ? await prisma.clinic.findMany({
          where: { id: { in: clinicIds } },
          select: { id: true, name: true, walletBalance: true },
        })
      : [];
  const clinicMetaMap = new Map(clinicsMeta.map((c) => [c.id, c]));

  const serializedProviders = providers.map((p) => {
    const envName = p.apiKeyEnvName?.trim() || "";
    const isLiara = p.key.toUpperCase() === "LIARA";
    const isEnvConfigured = envName
      ? Boolean(process.env[envName]?.trim())
      : isLiara
      ? Boolean(process.env.LIARA_API_KEY?.trim())
      : false;
    const isBaseUrlConfigured =
      Boolean(p.baseUrl?.trim()) ||
      (isLiara && Boolean(process.env.LIARA_AI_BASE_URL?.trim()));

    return {
      id: p.id,
      key: p.key,
      title: p.title,
      adapterType: p.adapterType,
      baseUrl: p.baseUrl,
      apiKeyEnvName: p.apiKeyEnvName,
      defaultHeadersJson: JSON.stringify(p.defaultHeaders ?? {}, null, 2),
      commissionPercent: p.commissionPercent,
      isActive: p.isActive,
      isDefault: p.isDefault,
      sortOrder: p.sortOrder,
      notes: p.notes,
      modelsCount: p._count.models,
      isEnvConfigured,
      isBaseUrlConfigured,
    };
  });

  const serializedModels = models.map((m) => ({
    id: m.id,
    providerId: m.providerId,
    provider: m.provider,
    providerTitle: m.aiProvider?.title || m.provider,
    providerCommissionPercent: m.aiProvider?.commissionPercent ?? 0,
    providerIsActive: m.aiProvider?.isActive ?? true,
    modelKey: m.modelKey,
    title: m.title,
    kind: m.kind,
    pricingUnit: m.pricingUnit,
    inputPriceUsd: m.inputPriceUsd,
    cachedInputPriceUsd: m.cachedInputPriceUsd,
    outputPriceUsd: m.outputPriceUsd,
    commissionOverridePercent: m.commissionOverridePercent,
    markupPercent: m.markupPercent,
    isActive: m.isActive,
    isDefault: m.isDefault,
    sortOrder: m.sortOrder,
    description: m.description,
  }));

  const providerCostTomanTotal = roundToman(
    usageAgg._sum.providerCostToman ?? 0
  );
  const chargedTomanTotal = roundToman(usageAgg._sum.chargedAmountToman ?? 0);
  const netProfitTomanTotal = roundToman(
    chargedTomanTotal - providerCostTomanTotal
  );

  const usageReport: AdminAiUsageReportData = {
    range: activeRange,
    summary: {
      requestsCount: usageAgg._count.id,
      abortedCount,
      promptTokens: usageAgg._sum.promptTokens ?? 0,
      cachedPromptTokens: usageAgg._sum.cachedPromptTokens ?? 0,
      completionTokens: usageAgg._sum.completionTokens ?? 0,
      totalTokens: usageAgg._sum.totalTokens ?? 0,
      audioSeconds: Math.round((usageAgg._sum.audioSeconds ?? 0) * 10) / 10,
      baseModelCostUsd: roundUsd6(usageAgg._sum.baseModelCostUsd ?? 0),
      providerCommissionUsd: roundUsd6(
        usageAgg._sum.providerCommissionUsd ?? 0
      ),
      providerCostUsd: roundUsd6(usageAgg._sum.providerCostUsd ?? 0),
      providerCostToman: providerCostTomanTotal,
      chargedAmountToman: chargedTomanTotal,
      netProfitToman: netProfitTomanTotal,
    },
    byClinic: usageByClinicRaw
      .map((row) => {
        const meta = clinicMetaMap.get(row.clinicId);
        const providerToman = roundToman(row._sum.providerCostToman ?? 0);
        const chargedToman = roundToman(row._sum.chargedAmountToman ?? 0);
        return {
          clinicId: row.clinicId,
          clinicName: meta?.name || row.clinicId,
          walletBalance: roundToman(meta?.walletBalance ?? 0),
          requestsCount: row._count.id,
          totalTokens: row._sum.totalTokens ?? 0,
          audioSeconds: Math.round((row._sum.audioSeconds ?? 0) * 10) / 10,
          providerCostUsd: roundUsd6(row._sum.providerCostUsd ?? 0),
          providerCostToman: providerToman,
          chargedAmountToman: chargedToman,
          netProfitToman: roundToman(chargedToman - providerToman),
        };
      })
      .sort((a, b) => b.chargedAmountToman - a.chargedAmountToman),
    byModel: usageByModelRaw
      .map((row) => {
        const providerToman = roundToman(row._sum.providerCostToman ?? 0);
        const chargedToman = roundToman(row._sum.chargedAmountToman ?? 0);
        return {
          providerKey: row.providerKey,
          modelKey: row.modelKey,
          kind: row.kind,
          requestsCount: row._count.id,
          totalTokens: row._sum.totalTokens ?? 0,
          cachedPromptTokens: row._sum.cachedPromptTokens ?? 0,
          audioSeconds: Math.round((row._sum.audioSeconds ?? 0) * 10) / 10,
          providerCostUsd: roundUsd6(row._sum.providerCostUsd ?? 0),
          providerCostToman: providerToman,
          chargedAmountToman: chargedToman,
          netProfitToman: roundToman(chargedToman - providerToman),
        };
      })
      .sort((a, b) => b.chargedAmountToman - a.chargedAmountToman),
    recentLogs: recentLogsRaw.map((log) => {
      const providerToman = roundToman(log.providerCostToman);
      const chargedToman = roundToman(log.chargedAmountToman);
      return {
        id: log.id,
        clinicId: log.clinicId,
        clinicName: log.clinic.name,
        staffName: log.clinicUser?.user.fullName || "—",
        providerKey: log.providerKey,
        modelTitle: log.model?.title || log.modelKey,
        modelKey: log.modelKey,
        kind: log.kind,
        mode: log.mode,
        promptTokens: log.promptTokens,
        cachedPromptTokens: log.cachedPromptTokens,
        completionTokens: log.completionTokens,
        totalTokens: log.totalTokens,
        audioSeconds: Math.round(log.audioSeconds * 10) / 10,
        usdToTomanRate: log.usdToTomanRate,
        providerCommissionPercent: log.providerCommissionPercent,
        providerCostUsd: roundUsd6(log.providerCostUsd),
        providerCostToman: providerToman,
        chargedAmountToman: chargedToman,
        netProfitToman: roundToman(chargedToman - providerToman),
        wasAborted: log.wasAborted,
        createdAt: log.createdAt.toISOString(),
      };
    }),
  };

  return (
    <AiModelsManagementClient
      initialProviders={serializedProviders}
      initialModels={serializedModels}
      initialRate={{
        ...exchangeRate,
        providerUpdatedAt:
          exchangeRate.providerUpdatedAt?.toISOString() ?? null,
        lastFetchedAt: exchangeRate.lastFetchedAt?.toISOString() ?? null,
      }}
      initialTab={initialTab}
      usageReport={usageReport}
    />
  );
}
