import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import {
  ALL_PROFILE_FIELDS,
  DEFAULT_PROFILE_FIELDS,
  type ProfileFieldKey,
} from "@/lib/domain/client-portal/profile-completeness";
import {
  parseAppointmentReminderSettings,
  parseWebPushSettings,
} from "@/lib/domain/client-portal/web-push-config";
import { ClientPortalSettingsClient } from "@/components/clinic-dashboard/settings/client-portal-settings-client";

export const metadata = {
  title: "تنظیمات پرتال مراجعین | پنل کلینیک",
};

const VALID_FIELD_KEYS = new Set<ProfileFieldKey>(
  ALL_PROFILE_FIELDS.map((f) => f.key)
);

export default async function ClientPortalSettingsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const canManage =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "management.settings");

  if (!canManage) {
    redirect("/clinic-dashboard");
  }

  const clinic = await prisma.clinic.findUnique({
    where: { id: ctx.clinicId },
    select: {
      name: true,
      clientPortalConfig: true,
    },
  });

  if (!clinic) {
    redirect("/clinic-dashboard");
  }

  const raw =
    clinic.clientPortalConfig &&
    typeof clinic.clientPortalConfig === "object" &&
    !Array.isArray(clinic.clientPortalConfig)
      ? (clinic.clientPortalConfig as Record<string, unknown>)
      : {};

  const parsedFields = Array.isArray(raw.profileRewardRequiredFields)
    ? (raw.profileRewardRequiredFields as unknown[]).filter(
        (k): k is ProfileFieldKey =>
          typeof k === "string" && VALID_FIELD_KEYS.has(k as ProfileFieldKey)
      )
    : [];

  return (
    <ClientPortalSettingsClient
      clinicName={clinic.name}
      initialConfig={{
        allowAttachmentsView: Boolean(raw.allowAttachmentsView),
        callCenterEnabled: Boolean(raw.callCenterEnabled),
        allowRescheduleRequest:
          raw.allowRescheduleRequest === undefined
            ? true
            : Boolean(raw.allowRescheduleRequest),
        showOffersAndDiscounts:
          raw.showOffersAndDiscounts === undefined
            ? true
            : Boolean(raw.showOffersAndDiscounts),
        profileRewardEnabled: Boolean(raw.profileRewardEnabled),
        profileRewardAmount:
          typeof raw.profileRewardAmount === "number" &&
          Number.isFinite(raw.profileRewardAmount)
            ? Math.max(0, Math.floor(raw.profileRewardAmount))
            : 0,
        profileRewardRequiredFields:
          parsedFields.length > 0 ? parsedFields : DEFAULT_PROFILE_FIELDS,
        webPushSettings: parseWebPushSettings(clinic.clientPortalConfig),
        reminderSettings: parseAppointmentReminderSettings(
          clinic.clientPortalConfig
        ),
      }}
    />
  );
}
