import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { OnlineBookingSettingsClient } from "@/components/clinic-dashboard/appointments/online-booking-settings-client";
import type { StaffDepositRuleItem } from "./actions";

export const metadata = {
  title: "تنظیمات نوبت‌دهی آنلاین | پنل کلینیک",
};

export default async function OnlineBookingSettingsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const canManage =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "appointments.settings") ||
    hasPermission(ctx.clinicUser, "management.settings");

  if (!canManage) {
    redirect("/clinic-dashboard");
  }

  const [hasSmartMultiBookingModule, setting, staffRows, clinicRow] =
    await Promise.all([
      hasClinicModuleAccess(ctx.clinicId, "smart_multi_booking"),
      prisma.onlineBookingSetting.findUnique({
        where: { clinicId: ctx.clinicId },
      }),
      prisma.clinicUser.findMany({
        where: {
          clinicId: ctx.clinicId,
          deletedAt: null,
          isActive: true,
        },
        orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }],
        include: {
          user: { select: { fullName: true } },
        },
      }),
      prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { fileCompletenessConfig: true },
      }),
    ]);

  const configObj =
    clinicRow?.fileCompletenessConfig &&
    typeof clinicRow.fileCompletenessConfig === "object"
      ? (clinicRow.fileCompletenessConfig as Record<string, unknown>)
      : {};

  const skipSingleStaffStep =
    typeof configObj.onlineBookingSkipSingleStaff === "boolean"
      ? configObj.onlineBookingSkipSingleStaff
      : true;

  const defaultSlug = (ctx.clinic.subdomain || ctx.clinic.id)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const parsedStaffRules: StaffDepositRuleItem[] = Array.isArray(
    setting?.staffDepositRules
  )
    ? (setting.staffDepositRules as unknown as StaffDepositRuleItem[])
    : [];

  return (
    <OnlineBookingSettingsClient
      clinicName={ctx.clinic.name}
      hasSmartMultiBookingModule={hasSmartMultiBookingModule}
      staffList={staffRows.map((st) => ({
        id: st.id,
        fullName: st.user.fullName || st.jobTitle,
        jobTitle: st.jobTitle,
      }))}
      initialSetting={{
        isEnabled: setting?.isEnabled ?? false,
        slug: setting?.slug ?? defaultSlug,
        requireOtp: setting?.requireOtp ?? false,
        allowMultiSubService: setting?.allowMultiSubService ?? true,
        allowMultiService: setting?.allowMultiService ?? false,
        skipSingleStaffStep,
        maxSecretaryRequestDates: setting?.maxSecretaryRequestDates ?? 5,
        is24Hours: setting?.is24Hours ?? false,
        genderFieldMode: setting?.genderFieldMode ?? "OPTIONAL",
        birthDateFieldMode: setting?.birthDateFieldMode ?? "OPTIONAL",
        nationalIdFieldMode: setting?.nationalIdFieldMode ?? "OPTIONAL",
        paymentMode: setting?.paymentMode ?? "NONE",
        depositAmount: setting?.depositAmount ?? 0,
        noShowPolicy: setting?.noShowPolicy ?? "FORFEIT",
        staffDepositRules: parsedStaffRules,
        maxPendingPerClient: setting?.maxPendingPerClient ?? 2,
        welcomeMessage: setting?.welcomeMessage ?? "",
      }}
    />
  );
}
