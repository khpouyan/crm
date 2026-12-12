// app/clinic-dashboard/(dashboard)/percase-commission/page.tsx
import { unstable_noStore as noStore } from "next/cache";
import Link from "next/link";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { Button } from "@/components/ui/button";
import { RulesClient } from "@/components/clinic-dashboard/percase-commission/rules-client";
import type { CommissionDefaultSettings } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "کمیسیون و پرکیس — قوانین سهم | پنل کلینیک",
};

export default async function RulesPage() {
  noStore();
  const ctx = await getCurrentClinicContext();
  if (!ctx) return null;

  const moduleEnabled = await hasClinicModuleAccess(ctx.clinicId, "commission");
  if (!moduleEnabled) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center"
        dir="rtl"
      >
        <div className="flex size-11 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
          <Lock className="size-5" />
        </div>
        <h1 className="text-base font-bold">ماژول کمیسیون و پرکیس فعال نیست</h1>
        <p className="max-w-md text-xs text-muted-foreground">
          این ماژول برای کلینیک شما فعال یا تمدید نشده است. برای استفاده از امکانات
          کمیسیون و پرکیس، پلن یا ماژول مربوطه را فعال کنید.
        </p>
        <Button
          type="button"
          size="sm"
          nativeButton={false}
          render={<Link href="/clinic-dashboard/settings/clinic-profile" />}
        >
          مشاهده وضعیت اشتراک و ماژول‌ها
        </Button>
      </div>
    );
  }

  if (
    !ctx.clinicUser.isOwner &&
    !hasPermission(ctx.clinicUser, "finance.commission")
  ) {
    return (
      <div
        className="rounded-xl border bg-card p-6 text-center text-sm text-destructive"
        dir="rtl"
      >
        شما مجوز دسترسی به مدیریت قوانین کمیسیون و پرکیس را ندارید.
      </div>
    );
  }

  const [staffMembers, services, rules, clinicRecord] = await Promise.all([
    prisma.clinicUser.findMany({
      where: { clinicId: ctx.clinicId, deletedAt: null },
      select: {
        id: true,
        jobTitle: true,
        canBeTherapist: true,
        canBeAssistant: true,
        canBeReferrer: true,
        user: { select: { fullName: true, phone: true } },
      },
      orderBy: [{ jobTitle: "asc" }, { user: { fullName: "asc" } }],
    }),
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        title: true,
        subServices: {
          select: { id: true, title: true },
          orderBy: { title: "asc" },
        },
      },
      orderBy: { title: "asc" },
    }),
    prisma.commissionRule.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        clinicUserId: true,
        role: true,
        serviceId: true,
        subServiceId: true,
        calcType: true,
        value: true,
        baseType: true,
        deductPurchaseCost: true,
        removeProductCost: true,
        profitShare: true,
        deductDiscount: true,
        addExtraCharge: true,
        deductCreditFeeFromStaff: true,
        deductCreditFeeFromClinic: true,
        effectiveFrom: true,
        effectiveTo: true,
        isActive: true,
        clinicUser: {
          select: {
            jobTitle: true,
            user: { select: { fullName: true } },
          },
        },
        service: { select: { id: true, title: true } },
        subService: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { fileCompletenessConfig: true },
    }),
  ]);

  const rawCfg =
    clinicRecord?.fileCompletenessConfig &&
    typeof clinicRecord.fileCompletenessConfig === "object"
      ? (clinicRecord.fileCompletenessConfig as Record<string, unknown>)
      : {};
  const savedDefaults =
    rawCfg.commissionDefaults && typeof rawCfg.commissionDefaults === "object"
      ? (rawCfg.commissionDefaults as Partial<CommissionDefaultSettings>)
      : {};

  const initialDefaultSettings: CommissionDefaultSettings = {
    deductPurchaseCost:
      typeof savedDefaults.deductPurchaseCost === "boolean"
        ? savedDefaults.deductPurchaseCost
        : true,
    removeProductCost: Boolean(savedDefaults.removeProductCost),
    profitShare: Boolean(savedDefaults.profitShare),
    deductDiscount: Boolean(savedDefaults.deductDiscount),
    addExtraCharge: Boolean(savedDefaults.addExtraCharge),
    deductCreditFeeFromStaff: Boolean(savedDefaults.deductCreditFeeFromStaff),
    deductCreditFeeFromClinic: Boolean(savedDefaults.deductCreditFeeFromClinic),
  };

  return (
    <RulesClient
      initialDefaultSettings={initialDefaultSettings}
      staffOptions={staffMembers.map((m) => ({
        value: m.id,
        label: m.user.fullName || m.jobTitle || "پرسنل",
        phone: m.user.phone || "",
        jobTitle: m.jobTitle || "",
        canBeTherapist: m.canBeTherapist,
        canBeAssistant: m.canBeAssistant,
        canBeReferrer: m.canBeReferrer,
      }))}
      services={services.map((s) => ({
        id: s.id,
        title: s.title,
        subServices: s.subServices.map((ss) => ({ id: ss.id, title: ss.title })),
      }))}
      rules={rules.map((r) => ({
        id: r.id,
        clinicUserId: r.clinicUserId,
        clinicUserName:
          r.clinicUser.user?.fullName || r.clinicUser.jobTitle || "پرسنل",
        role: r.role,
        serviceId: r.serviceId ?? null,
        serviceTitle: r.service?.title || "همه خدمات",
        subServiceId: r.subServiceId ?? null,
        subServiceTitle: r.subService?.title || "همه زیرخدمات",
        calcType: r.calcType,
        value: r.value,
        baseType: r.baseType,
        deductPurchaseCost: r.deductPurchaseCost,
        removeProductCost: r.removeProductCost,
        profitShare: r.profitShare,
        deductDiscount: r.deductDiscount,
        addExtraCharge: r.addExtraCharge,
        deductCreditFeeFromStaff: r.deductCreditFeeFromStaff,
        deductCreditFeeFromClinic: r.deductCreditFeeFromClinic,
        effectiveFrom: r.effectiveFrom?.toISOString() ?? null,
        effectiveTo: r.effectiveTo?.toISOString() ?? null,
        isActive: r.isActive,
      }))}
    />
  );
}
