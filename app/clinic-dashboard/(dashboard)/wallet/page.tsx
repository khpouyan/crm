// app/clinic-dashboard/(dashboard)/wallet/page.tsx
import { redirect } from "next/navigation";
import { ClinicWalletCategory } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { roundToman } from "@/lib/domain/billing/clinic-wallet";
import {
  ClinicWalletClient,
  type ClinicWalletRange,
  type ClinicWalletTabKey,
  type ClinicWalletCategoryFilter,
} from "@/components/clinic-dashboard/wallet/clinic-wallet-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "کیف پول واحد و گزارش مصرف | پنل کلینیک",
};

function parseRange(raw?: string): ClinicWalletRange {
  if (raw === "7" || raw === "30" || raw === "90" || raw === "all") {
    return raw;
  }
  return "30";
}

function parseTab(raw?: string): ClinicWalletTabKey {
  if (raw === "ai-usage") return "ai-usage";
  return "transactions";
}

function parseCategory(raw?: string): ClinicWalletCategoryFilter {
  if (!raw || raw === "ALL") return "ALL";
  const valid = new Set<string>(Object.values(ClinicWalletCategory));
  return valid.has(raw) ? (raw as ClinicWalletCategory) : "ALL";
}

function getTehranSinceDate(range: ClinicWalletRange): Date | undefined {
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

/**
 * حذف اطلاعات داخلی (نام پروایدر و نرخ دلار) از شرح تراکنش برای نمایش امن در پنل کلینیک
 */
function sanitizeClinicTxDescription(
  category: ClinicWalletCategory,
  description: string | null
): string | null {
  if (!description) return null;
  if (category !== ClinicWalletCategory.AI_ASSISTANT) return description;

  const cleanParts = description
    .split("•")
    .map((part) => part.trim())
    .filter(
      (part) =>
        part.length > 0 &&
        !part.startsWith("پروایدر:") &&
        !part.startsWith("دلار:") &&
        !part.startsWith("نرخ دلار:")
    );

  return cleanParts.length > 0 ? cleanParts.join(" • ") : null;
}

export default async function ClinicWalletPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; tab?: string; category?: string }>;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  const canView =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "management.settings") ||
    hasPermission(ctx.clinicUser, "finance.accounting");

  if (!canView) {
    redirect("/clinic-dashboard");
  }

  const sp = await searchParams;
  const range = parseRange(sp.days);
  const initialTab = parseTab(sp.tab);
  const selectedCategory = parseCategory(sp.category);
  const sinceDate = getTehranSinceDate(range);
  const dateWhere = sinceDate ? { createdAt: { gte: sinceDate } } : {};

  const [
    clinicRow,
    txByType,
    deductByCategory,
    transactionsRaw,
    aiAgg,
    aiByModelRaw,
    recentAiLogsRaw,
  ] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { walletBalance: true, smsBalance: true },
    }),
    prisma.clinicWalletTransaction.groupBy({
      by: ["type"],
      where: { clinicId: ctx.clinicId, ...dateWhere },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.clinicWalletTransaction.groupBy({
      by: ["category"],
      where: {
        clinicId: ctx.clinicId,
        type: { in: ["DEDUCT", "ADJUSTMENT"] },
        ...dateWhere,
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.clinicWalletTransaction.findMany({
      where: {
        clinicId: ctx.clinicId,
        ...dateWhere,
        ...(selectedCategory !== "ALL" ? { category: selectedCategory } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.clinicAiUsageLog.aggregate({
      where: { clinicId: ctx.clinicId, ...dateWhere },
      _count: { id: true },
      _sum: {
        promptTokens: true,
        cachedPromptTokens: true,
        completionTokens: true,
        totalTokens: true,
        audioSeconds: true,
        chargedAmountToman: true,
      },
    }),
    prisma.clinicAiUsageLog.groupBy({
      by: ["modelId", "kind"],
      where: { clinicId: ctx.clinicId, ...dateWhere },
      _count: { id: true },
      _sum: {
        promptTokens: true,
        cachedPromptTokens: true,
        completionTokens: true,
        totalTokens: true,
        audioSeconds: true,
        chargedAmountToman: true,
      },
    }),
    prisma.clinicAiUsageLog.findMany({
      where: { clinicId: ctx.clinicId, ...dateWhere },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        clinicUser: { select: { user: { select: { fullName: true } } } },
        model: { select: { title: true } },
      },
    }),
  ]);

  const modelIds = Array.from(
    new Set(
      aiByModelRaw
        .map((row) => row.modelId)
        .filter((id): id is string => Boolean(id))
    )
  );
  const modelsMeta =
    modelIds.length > 0
      ? await prisma.platformAiModel.findMany({
          where: { id: { in: modelIds } },
          select: { id: true, title: true },
        })
      : [];
  const modelTitleById = new Map(modelsMeta.map((m) => [m.id, m.title]));

  const totalChargedToman = roundToman(
    txByType
      .filter((item) => item.type === "CHARGE" || item.type === "REFUND")
      .reduce((sum, item) => sum + (item._sum.amount ?? 0), 0)
  );

  const totalDeductedToman = roundToman(
    txByType
      .filter((item) => item.type === "DEDUCT" || item.type === "ADJUSTMENT")
      .reduce((sum, item) => sum + (item._sum.amount ?? 0), 0)
  );

  const categoryBreakdown = deductByCategory
    .map((item) => ({
      category: item.category,
      amountToman: roundToman(item._sum.amount ?? 0),
      count: item._count.id,
    }))
    .sort((a, b) => b.amountToman - a.amountToman);

  const aiByModel = aiByModelRaw
    .map((row) => {
      const promptTokens = row._sum.promptTokens ?? 0;
      const cachedPromptTokens = row._sum.cachedPromptTokens ?? 0;
      return {
        key: `${row.modelId ?? "deleted"}-${row.kind}`,
        modelTitle:
          (row.modelId ? modelTitleById.get(row.modelId) : null) ||
          (row.kind === "STT" ? "مدل صوتی" : "مدل تحلیلی"),
        kind: row.kind,
        requestsCount: row._count.id,
        uncachedPromptTokens: Math.max(0, promptTokens - cachedPromptTokens),
        cachedPromptTokens,
        completionTokens: row._sum.completionTokens ?? 0,
        totalTokens: row._sum.totalTokens ?? 0,
        audioSeconds: Math.round((row._sum.audioSeconds ?? 0) * 10) / 10,
        chargedAmountToman: roundToman(row._sum.chargedAmountToman ?? 0),
      };
    })
    .sort((a, b) => b.chargedAmountToman - a.chargedAmountToman);

  return (
    <ClinicWalletClient
      clinicName={ctx.clinic.name}
      walletBalance={roundToman(clinicRow?.walletBalance ?? 0)}
      smsBalance={clinicRow?.smsBalance ?? 0}
      range={range}
      initialTab={initialTab}
      selectedCategory={selectedCategory}
      summary={{
        totalChargedToman,
        totalDeductedToman,
        aiRequestsCount: aiAgg._count.id,
        aiTotalTokens: aiAgg._sum.totalTokens ?? 0,
        aiCachedTokens: aiAgg._sum.cachedPromptTokens ?? 0,
        aiAudioSeconds: Math.round((aiAgg._sum.audioSeconds ?? 0) * 10) / 10,
        aiChargedToman: roundToman(aiAgg._sum.chargedAmountToman ?? 0),
      }}
      categoryBreakdown={categoryBreakdown}
      transactions={transactionsRaw.map((tx) => ({
        id: tx.id,
        type: tx.type,
        category: tx.category,
        amount: roundToman(tx.amount),
        balanceAfter: roundToman(tx.balanceAfter),
        title: tx.title,
        description: sanitizeClinicTxDescription(tx.category, tx.description),
        createdAt: tx.createdAt.toISOString(),
      }))}
      aiByModel={aiByModel}
      recentAiLogs={recentAiLogsRaw.map((log) => ({
        id: log.id,
        staffName: log.clinicUser?.user.fullName || "پرسنل",
        modelTitle:
          log.model?.title ||
          (log.kind === "STT" ? "مدل صوتی" : "مدل تحلیلی"),
        kind: log.kind,
        mode: log.mode,
        uncachedPromptTokens: Math.max(
          0,
          log.promptTokens - log.cachedPromptTokens
        ),
        cachedPromptTokens: log.cachedPromptTokens,
        completionTokens: log.completionTokens,
        totalTokens: log.totalTokens,
        audioSeconds: Math.round(log.audioSeconds * 10) / 10,
        chargedAmountToman: roundToman(log.chargedAmountToman),
        wasAborted: log.wasAborted,
        createdAt: log.createdAt.toISOString(),
      }))}
    />
  );
}
