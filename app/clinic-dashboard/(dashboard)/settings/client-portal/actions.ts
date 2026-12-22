"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  ALL_PROFILE_FIELDS,
  DEFAULT_PROFILE_FIELDS,
  type ProfileFieldKey,
} from "@/lib/domain/client-portal/profile-completeness";
import {
  DEFAULT_REMINDER_SETTINGS,
  DEFAULT_WEB_PUSH_SETTINGS,
  type AppointmentReminderSettings,
  type WebPushSettings,
} from "@/lib/domain/client-portal/web-push-config";

const SETTINGS_PATH = "/clinic-dashboard/settings/client-portal";

const VALID_PROFILE_FIELD_KEYS = new Set<ProfileFieldKey>(
  ALL_PROFILE_FIELDS.map((f) => f.key)
);

export interface ClientPortalConfigInput {
  allowAttachmentsView: boolean;
  callCenterEnabled: boolean;
  allowRescheduleRequest: boolean;
  showOffersAndDiscounts: boolean;
  profileRewardEnabled: boolean;
  profileRewardAmount: number;
  profileRewardRequiredFields: ProfileFieldKey[];
  webPushSettings: WebPushSettings;
  reminderSettings: AppointmentReminderSettings;
}

export async function saveClientPortalConfigAction(
  input: ClientPortalConfigInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const canManage =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "management.settings");

    if (!canManage) {
      return {
        success: false,
        error: "شما مجوز مدیریت تنظیمات پرتال مراجعین را ندارید.",
      };
    }

    const rawAmount = Number(
      normalizePersianDigits(String(input.profileRewardAmount ?? 0)).replace(
        /[^\d]/g,
        ""
      )
    );
    const cleanRewardAmount = Number.isFinite(rawAmount)
      ? Math.max(0, Math.floor(rawAmount))
      : 0;

    if (input.profileRewardEnabled && cleanRewardAmount <= 0) {
      return {
        success: false,
        error:
          "در صورت فعال بودن پاداش تکمیل پروفایل، مبلغ پاداش باید بیشتر از صفر تومان باشد.",
      };
    }

    const cleanRequiredFields = Array.from(
      new Set(
        (input.profileRewardRequiredFields || []).filter((key) =>
          VALID_PROFILE_FIELD_KEYS.has(key)
        )
      )
    );

    if (input.profileRewardEnabled && cleanRequiredFields.length === 0) {
      return {
        success: false,
        error:
          "برای اعطای پاداش تکمیل پروفایل، حداقل یک فیلد الزامی انتخاب کنید.",
      };
    }

    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { clientPortalConfig: true },
    });

    const existingConfig =
      clinic?.clientPortalConfig &&
      typeof clinic.clientPortalConfig === "object" &&
      !Array.isArray(clinic.clientPortalConfig)
        ? (clinic.clientPortalConfig as Record<string, unknown>)
        : {};

    const wp = input.webPushSettings ?? DEFAULT_WEB_PUSH_SETTINGS;
    const cleanWebPushSettings: WebPushSettings = {
      enabled: Boolean(wp.enabled),
      appointmentBooked: Boolean(wp.appointmentBooked),
      appointmentUpdated: Boolean(wp.appointmentUpdated),
      appointmentCanceled: Boolean(wp.appointmentCanceled),
      appointmentReschedule: Boolean(wp.appointmentReschedule),
      appointmentReminder: Boolean(wp.appointmentReminder),
      discountAndOffers: Boolean(wp.discountAndOffers),
      walletTransactions: Boolean(wp.walletTransactions),
    };

    const rm = input.reminderSettings ?? DEFAULT_REMINDER_SETTINGS;
    const parsedHours = Number(rm.hoursBefore);
    const cleanReminderSettings: AppointmentReminderSettings = {
      enabled: Boolean(rm.enabled),
      hoursBefore:
        Number.isFinite(parsedHours) && parsedHours >= 1 && parsedHours <= 168
          ? Math.floor(parsedHours)
          : 24,
      allowClientConfirm: Boolean(rm.allowClientConfirm),
      allowClientCancelRequest: Boolean(rm.allowClientCancelRequest),
      sendViaWebPush: Boolean(rm.sendViaWebPush),
    };

    const nextConfig = {
      ...existingConfig,
      allowAttachmentsView: Boolean(input.allowAttachmentsView),
      callCenterEnabled: Boolean(input.callCenterEnabled),
      allowRescheduleRequest: Boolean(input.allowRescheduleRequest),
      showOffersAndDiscounts: Boolean(input.showOffersAndDiscounts),
      profileRewardEnabled: Boolean(input.profileRewardEnabled),
      profileRewardAmount: input.profileRewardEnabled ? cleanRewardAmount : 0,
      profileRewardRequiredFields:
        cleanRequiredFields.length > 0
          ? cleanRequiredFields
          : DEFAULT_PROFILE_FIELDS,
      webPushSettings: cleanWebPushSettings,
      reminderSettings: cleanReminderSettings,
    };

    await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        clientPortalConfig: JSON.parse(JSON.stringify(nextConfig)),
      },
    });

    revalidatePath(SETTINGS_PATH);
    revalidatePath("/dashboard", "layout");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ذخیره تنظیمات پرتال مراجعین.",
    };
  }
}
