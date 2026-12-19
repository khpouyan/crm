// app/clinic-dashboard/(dashboard)/settings/panel/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { PanelSettingsClient } from "@/components/clinic-dashboard/settings/panel-settings/panel-settings-client";

export const metadata = {
  title: "تنظیمات پنل | پنل کلینیک",
};

export default async function PanelSettingsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const canManageFiles =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "management.settings");

  const clinic = await prisma.clinic.findUnique({
    where: { id: ctx.clinicId },
    select: {
      name: true,
      fileNumberAutoEnabled: true,
      fileNumberStartFrom: true,
      invoiceNumberAutoEnabled: true,
      invoiceNumberStartFrom: true,
      fileCompletenessConfig: true,
    },
  });

  if (!clinic) redirect("/clinic-dashboard");

  return (
    <PanelSettingsClient
      userId={ctx.clinicUserId}
      clinicName={clinic.name}
      canManageFiles={canManageFiles}
      numbering={{
        fileNumberAutoEnabled: clinic.fileNumberAutoEnabled,
        fileNumberStartFrom: clinic.fileNumberStartFrom,
        invoiceNumberAutoEnabled: clinic.invoiceNumberAutoEnabled,
        invoiceNumberStartFrom: clinic.invoiceNumberStartFrom,
      }}
      completenessConfig={
        (clinic.fileCompletenessConfig as Record<string, unknown>) || {}
      }
    />
  );
}
