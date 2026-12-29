// app/admin-dashboard/(dashboard)/clinics/[id]/page.tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { ensureDefaultPlatformModules } from "@/lib/clinic-permissions";
import { roundToman } from "@/lib/domain/billing/clinic-wallet";
import { ClinicProfile } from "@/components/admin-dashboard/clinics/clinic-profile";
import {
  DEFAULT_CLINIC_MODULES,
  type ClinicModuleKey,
  type ClinicModulesState,
} from "@/components/admin-dashboard/clinics/clinic-profile/types";

export const dynamic = "force-dynamic";

const PLATFORM_TO_UI_MODULE_KEY: Record<string, ClinicModuleKey> = {
  sms_panel: "sms",
  data_export: "dataExport",
  commission: "commission",
  ai_assistant: "socialAssistant",
  voice_entry: "voiceAssistant",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SingleClinicPage({ params }: PageProps) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);

  await ensureDefaultPlatformModules();

  const [clinic, availablePlans, walletStats, aiUsageAgg] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: decodedId },
      include: {
        activePlan: {
          select: { id: true, name: true, maxStaff: true, durationDays: true },
        },
        moduleAccesses: {
          include: {
            module: { select: { key: true, isActive: true } },
          },
        },
        _count: {
          select: {
            users: { where: { deletedAt: null, isActive: true } },
          },
        },
        users: {
          where: { isOwner: true, deletedAt: null },
          include: { user: { select: { fullName: true, phone: true } } },
          take: 1,
        },
        subscriptions: {
          include: { plan: { select: { name: true } } },
          orderBy: { startDate: "desc" },
          take: 15,
        },
        supportTickets: {
          orderBy: { updatedAt: "desc" },
          take: 15,
        },
        smsLogs: {
          orderBy: { sentAt: "desc" },
          take: 20,
        },
        walletTransactions: {
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    }),
    prisma.plan.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        modules: {
          include: {
            module: { select: { key: true, title: true } },
          },
        },
      },
    }),
    prisma.clinicWalletTransaction.groupBy({
      by: ["type"],
      where: { clinicId: decodedId },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.clinicAiUsageLog.aggregate({
      where: { clinicId: decodedId },
      _count: { id: true },
      _sum: {
        totalTokens: true,
        audioSeconds: true,
        providerCostToman: true,
        chargedAmountToman: true,
      },
    }),
  ]);

  if (!clinic) {
    notFound();
  }

  const owner = clinic.users[0];
  const nowMs = Date.now();
  const daysRemaining = clinic.planExpiresAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(clinic.planExpiresAt).getTime() - nowMs) / 86400000
        )
      )
    : 0;

  const latestSub = clinic.subscriptions[0];
  const derivedStartDate = latestSub?.startDate
    ? latestSub.startDate
    : clinic.planExpiresAt && clinic.activePlan?.durationDays
    ? new Date(
        new Date(clinic.planExpiresAt).getTime() -
          clinic.activePlan.durationDays * 86400000
      )
    : clinic.createdAt;

  const cfg =
    clinic.fileCompletenessConfig &&
    typeof clinic.fileCompletenessConfig === "object"
      ? (clinic.fileCompletenessConfig as Record<string, unknown>)
      : {};

  const savedSocials =
    cfg.adminSocialChannels && typeof cfg.adminSocialChannels === "object"
      ? (cfg.adminSocialChannels as Record<
          string,
          { handle?: string; channel?: string; phone?: string }
        >)
      : {};

  const savedModules =
    cfg.activeModules && typeof cfg.activeModules === "object"
      ? (cfg.activeModules as Partial<ClinicModulesState>)
      : {};

  const effectiveModules: ClinicModulesState = {
    ...DEFAULT_CLINIC_MODULES,
    ...savedModules,
    commission: false,
  };

  for (const access of clinic.moduleAccesses) {
    const uiKey = PLATFORM_TO_UI_MODULE_KEY[access.module.key];
    if (!uiKey) continue;
    const notExpired =
      !access.expiresAt || new Date(access.expiresAt).getTime() > nowMs;
    effectiveModules[uiKey] = Boolean(
      access.isEnabled && access.module.isActive && notExpired
    );
  }

  const effectiveMaxStaff =
    typeof clinic.maxStaffOverride === "number"
      ? clinic.maxStaffOverride
      : clinic.activePlan?.maxStaff ?? 5;

  const totalCharged = roundToman(
    walletStats
      .filter((s) => s.type === "CHARGE" || s.type === "REFUND")
      .reduce((acc, s) => acc + (s._sum.amount ?? 0), 0)
  );
  const totalDeducted = roundToman(
    walletStats
      .filter((s) => s.type === "DEDUCT" || s.type === "ADJUSTMENT")
      .reduce((acc, s) => acc + (s._sum.amount ?? 0), 0)
  );

  return (
    <div className="flex flex-1 flex-col" dir="rtl">
      <ClinicProfile
        initialData={{
          id: clinic.id,
          name: clinic.name,
          managerName: owner?.user?.fullName || "مدیر مرکز",
          registerPhone: owner?.user?.phone || "",
          officePhone: clinic.landlinePhone || "",
          secondaryPhone: clinic.secondaryPhone || "",
          postalCode: clinic.postalCode || "",
          medicalCouncilCode: clinic.medicalCouncilCode || "",
          province: clinic.province || "",
          city: clinic.city || "",
          address: clinic.address || "",
          website: clinic.website || "",
          instagram: clinic.instagram || "",
          activePlanId: clinic.activePlanId,
          activePlanName: clinic.activePlan?.name || "",
          planStartedAt: derivedStartDate
            ? derivedStartDate.toISOString()
            : null,
          planExpiresAt: clinic.planExpiresAt
            ? clinic.planExpiresAt.toISOString()
            : null,
          daysRemaining,
          smsBalance: clinic.smsBalance,
          walletBalance: roundToman(clinic.walletBalance),
          walletSummary: {
            totalChargedToman: totalCharged,
            totalDeductedToman: totalDeducted,
            aiRequestsCount: aiUsageAgg._count.id,
            aiTotalTokens: aiUsageAgg._sum.totalTokens ?? 0,
            aiAudioSeconds:
              Math.round((aiUsageAgg._sum.audioSeconds ?? 0) * 10) / 10,
            aiProviderCostToman: roundToman(
              aiUsageAgg._sum.providerCostToman ?? 0
            ),
            aiChargedToman: roundToman(
              aiUsageAgg._sum.chargedAmountToman ?? 0
            ),
          },
          walletTransactions: clinic.walletTransactions.map((tx) => ({
            id: tx.id,
            type: tx.type,
            category: tx.category,
            amount: roundToman(tx.amount),
            balanceAfter: roundToman(tx.balanceAfter),
            title: tx.title,
            description: tx.description,
            createdAt: tx.createdAt.toISOString(),
          })),
          maxStaffOverride: clinic.maxStaffOverride,
          effectiveMaxStaff,
          activeStaffCount: clinic._count.users,
          availablePlans: availablePlans.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description || "",
            durationDays: p.durationDays,
            price: p.price,
            maxStaff: p.maxStaff,
            moduleKeys: p.modules.map((m) => m.module.key),
            moduleTitles: p.modules.map((m) => m.module.title),
          })),
          modules: effectiveModules,
          socials: {
            instagram: {
              handle:
                savedSocials.instagram?.handle || clinic.instagram || "",
              phone: savedSocials.instagram?.phone || "",
            },
            telegram: {
              channel: savedSocials.telegram?.channel || "",
              phone: savedSocials.telegram?.phone || "",
            },
            bale: {
              channel: savedSocials.bale?.channel || "",
              phone: savedSocials.bale?.phone || "",
            },
            rubika: {
              channel: savedSocials.rubika?.channel || "",
              phone: savedSocials.rubika?.phone || "",
            },
            eitaa: {
              channel: savedSocials.eitaa?.channel || "",
              phone: savedSocials.eitaa?.phone || "",
            },
          },
          tickets: clinic.supportTickets.map((t) => ({
            id: t.id,
            subject: t.subject,
            department: t.department,
            status: t.status,
            priority: t.priority,
            updatedAt: t.updatedAt.toISOString(),
          })),
          smsLogs: clinic.smsLogs.map((l) => ({
            id: l.id,
            title: l.title || "پیامک",
            mobileNumber: l.mobileNumber,
            partsCount: l.partsCount,
            status: l.status,
            sentAt: l.sentAt.toISOString(),
          })),
          subscriptions: clinic.subscriptions.map((s) => ({
            id: s.id,
            planTitle: s.plan?.name || clinic.activePlan?.name || "اشتراک",
            paidAmount: s.paidAmount,
            status: s.status,
            endDate: s.endDate.toISOString(),
          })),
        }}
      />
    </div>
  );
}
