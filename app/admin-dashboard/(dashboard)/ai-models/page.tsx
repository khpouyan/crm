// app/admin-dashboard/(dashboard)/ai-models/page.tsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { ensureDefaultAiCatalog } from "@/lib/ai/billing";
import { getUsdToTomanRate } from "@/lib/integrations/exchange-rate";
import { AiModelsManagementClient } from "@/components/admin-dashboard/ai-models/ai-models-management-client";

export const metadata = {
  title: "مدل‌ها و پروایدرهای هوش مصنوعی | پنل مدیرکل",
};

export default async function AdminAiModelsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session_token")?.value;
  if (!token) redirect("/admin-dashboard/login");

  const session = await prisma.session.findUnique({
    where: { token },
    select: { userId: true, expiresAt: true },
  });
  if (!session || session.expiresAt < new Date()) {
    redirect("/admin-dashboard/login");
  }

  const admin = await prisma.systemAdmin.findFirst({
    where: { userId: session.userId },
    select: { id: true },
  });
  if (!admin) redirect("/admin-dashboard");

  await ensureDefaultAiCatalog();

  const [providers, models, exchangeRate] = await Promise.all([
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
  ]);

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
    />
  );
}
