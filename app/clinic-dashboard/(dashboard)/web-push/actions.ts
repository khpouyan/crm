"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { parseWebPushSettings } from "@/lib/domain/client-portal/web-push-config";
import { dispatchBulkClientNotifications } from "@/lib/integrations/notifications/dispatcher";

export async function toggleClinicWebPushCategoryAction(
  categoryKey: string,
  enabled: boolean
) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { clientPortalConfig: true },
    });

    const root =
      clinic?.clientPortalConfig &&
      typeof clinic.clientPortalConfig === "object" &&
      !Array.isArray(clinic.clientPortalConfig)
        ? (clinic.clientPortalConfig as Record<string, unknown>)
        : {};

    const currentWp = parseWebPushSettings(clinic?.clientPortalConfig);
    const keyMap: Record<string, keyof typeof currentWp> = {
      APPOINTMENT_BOOKED: "appointmentBooked",
      APPOINTMENT_EDITED: "appointmentUpdated",
      APPOINTMENT_RESCHEDULE: "appointmentReschedule",
      APPOINTMENT_CANCELED: "appointmentCanceled",
      APPOINTMENT_REMINDER: "appointmentReminder",
      DISCOUNT_CODE: "discountAndOffers",
      WALLET_INCREASED: "walletTransactions",
      WALLET_DECREASED: "walletTransactions",
    };

    const mappedKey = keyMap[categoryKey];
    const nextWp = mappedKey
      ? { ...currentWp, [mappedKey]: Boolean(enabled) }
      : currentWp;

    await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        clientPortalConfig: JSON.parse(
          JSON.stringify({
            ...root,
            webPushSettings: nextWp,
          })
        ),
      },
    });

    revalidatePath("/clinic-dashboard/web-push/system-messages");
    revalidatePath(`/clinic-dashboard/web-push/system-messages/${categoryKey}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در تغییر وضعیت دسته وب‌پوش.",
    };
  }
}

export async function createClinicCustomWebPushMessageAction(input: {
  categoryKey: string;
  title: string;
  body: string;
  activateNow: boolean;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const cleanTitle = input.title.trim();
    const cleanBody = input.body.trim();
    const cleanCategory = input.categoryKey.trim();

    if (!cleanTitle || !cleanBody || !cleanCategory) {
      return { success: false, error: "عنوان و متن پیام الزامی است." };
    }

    const uniqueKey = `wp_${ctx.clinicId.replace(/[^a-zA-Z0-9]/g, "")}_${cleanCategory.toLowerCase()}_${Date.now().toString(36)}`;

    await prisma.webPushTemplate.create({
      data: {
        key: uniqueKey,
        clinicId: ctx.clinicId,
        categoryKey: cleanCategory,
        title: cleanTitle,
        body: cleanBody,
        approvalStatus: "PendingReview",
        isActive: Boolean(input.activateNow),
      },
    });

    revalidatePath("/clinic-dashboard/web-push/system-messages");
    revalidatePath(`/clinic-dashboard/web-push/system-messages/${cleanCategory}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ثبت پیام وب‌پوش سفارشی.",
    };
  }
}

export async function setActiveClinicWebPushMessageAction(input: {
  categoryKey: string;
  templateId: string;
  isPlatformDefault?: boolean;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.webPushTemplate.updateMany({
      where: {
        clinicId: ctx.clinicId,
        categoryKey: input.categoryKey,
      },
      data: { isActive: false },
    });

    if (!input.isPlatformDefault) {
      await prisma.webPushTemplate.updateMany({
        where: {
          id: input.templateId,
          clinicId: ctx.clinicId,
        },
        data: { isActive: true },
      });
    }

    revalidatePath(`/clinic-dashboard/web-push/system-messages/${input.categoryKey}`);
    revalidatePath("/clinic-dashboard/web-push/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در فعال‌سازی قالب وب‌پوش.",
    };
  }
}

export async function deleteClinicCustomWebPushMessageAction(
  templateId: string,
  categoryKey: string
) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.webPushTemplate.deleteMany({
      where: { id: templateId, clinicId: ctx.clinicId },
    });

    revalidatePath(`/clinic-dashboard/web-push/system-messages/${categoryKey}`);
    revalidatePath("/clinic-dashboard/web-push/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف پیام سفارشی.",
    };
  }
}

export async function createCareWebPushTemplateAction(input: {
  title: string;
  serviceId?: string | null;
  beforeEnabled: boolean;
  beforeOffsetHours: number;
  beforeMessageBody: string;
  afterEnabled: boolean;
  afterOffsetHours: number;
  afterMessageBody: string;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const title = input.title.trim();
    if (!title) {
      return { success: false, error: "عنوان پیام مراقبتی الزامی است." };
    }

    const serviceId =
      input.serviceId && input.serviceId !== "ALL" ? input.serviceId : null;

    if (input.beforeEnabled && input.beforeMessageBody.trim()) {
      await prisma.careWebPushTemplate.create({
        data: {
          clinicId: ctx.clinicId,
          serviceId,
          title,
          triggerType: "BEFORE_VISIT",
          offsetHours: Math.max(1, Number(input.beforeOffsetHours) || 3),
          messageBody: input.beforeMessageBody.trim(),
          isActive: true,
        },
      });
    }

    if (input.afterEnabled && input.afterMessageBody.trim()) {
      await prisma.careWebPushTemplate.create({
        data: {
          clinicId: ctx.clinicId,
          serviceId,
          title,
          triggerType: "AFTER_VISIT",
          offsetHours: Math.max(1, Number(input.afterOffsetHours) || 4),
          messageBody: input.afterMessageBody.trim(),
          isActive: true,
        },
      });
    }

    revalidatePath("/clinic-dashboard/web-push/care-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ثبت پیام مراقبتی وب‌پوش.",
    };
  }
}

export async function toggleCareWebPushTemplateAction(
  id: string,
  isActive: boolean
) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.careWebPushTemplate.updateMany({
      where: { id, clinicId: ctx.clinicId },
      data: { isActive: Boolean(isActive) },
    });

    revalidatePath("/clinic-dashboard/web-push/care-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت.",
    };
  }
}

export async function deleteCareWebPushTemplateAction(id: string) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.careWebPushTemplate.deleteMany({
      where: { id, clinicId: ctx.clinicId },
    });

    revalidatePath("/clinic-dashboard/web-push/care-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف پیام مراقبتی.",
    };
  }
}

export async function createBulkWebPushCampaignAction(input: {
  title: string;
  messageBody: string;
  targetUrl?: string | null;
  scheduledFor?: string | null;
  sendImmediately?: boolean;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const title = input.title.trim();
    const messageBody = input.messageBody.trim();
    if (!title || !messageBody) {
      return { success: false, error: "عنوان و متن پیام انبوه الزامی است." };
    }

    const scheduledDate = input.scheduledFor ? new Date(input.scheduledFor) : null;
    const shouldSendNow = Boolean(input.sendImmediately) || !scheduledDate;

    const campaign = await prisma.bulkWebPushCampaign.create({
      data: {
        clinicId: ctx.clinicId,
        title,
        messageBody,
        targetUrl: input.targetUrl?.trim() || "/dashboard/inbox",
        scheduledFor: scheduledDate,
        status: shouldSendNow ? "SENT" : "SCHEDULED",
      },
    });

    if (shouldSendNow) {
      const clients = await prisma.client.findMany({
        where: { clinicId: ctx.clinicId },
        select: { id: true, userId: true },
        take: 500,
      });

      if (clients.length > 0) {
        await dispatchBulkClientNotifications({
          clinicId: ctx.clinicId,
          recipients: clients.map((c) => ({ userId: c.userId, clientId: c.id })),
          type: "GENERAL",
          eventKey: "discountAndOffers",
          title,
          body: messageBody,
          url: input.targetUrl?.trim() || "/dashboard/inbox",
        });

        await prisma.bulkWebPushCampaign.update({
          where: { id: campaign.id },
          data: { sentCount: clients.length },
        });
      }
    }

    revalidatePath("/clinic-dashboard/web-push/bulk-messages");
    revalidatePath("/clinic-dashboard/web-push/reports");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ثبت کمپین وب‌پوش.",
    };
  }
}
