"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { parseWebPushSettings } from "@/lib/domain/client-portal/web-push-config";
import { dispatchBulkClientNotifications } from "@/lib/integrations/notifications/dispatcher";

export type BulkTargetMode = "ALL" | "SERVICE" | "SELECTED_CLIENTS";

export interface BulkTargetFilters {
  mode: BulkTargetMode;
  serviceId?: string | null;
  subServiceId?: string | null;
  clientIds?: string[];
}

function parseBulkTargetFilters(raw: unknown): BulkTargetFilters {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { mode: "ALL" };
  }
  const obj = raw as Record<string, unknown>;
  const mode: BulkTargetMode =
    obj.mode === "SERVICE" || obj.mode === "SELECTED_CLIENTS"
      ? obj.mode
      : "ALL";
  return {
    mode,
    serviceId: typeof obj.serviceId === "string" ? obj.serviceId : null,
    subServiceId:
      typeof obj.subServiceId === "string" ? obj.subServiceId : null,
    clientIds: Array.isArray(obj.clientIds)
      ? obj.clientIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

async function resolveBulkRecipients(
  clinicId: string,
  filters: BulkTargetFilters
): Promise<Array<{ id: string; userId: string }>> {
  if (filters.mode === "SELECTED_CLIENTS") {
    const ids = filters.clientIds ?? [];
    if (ids.length === 0) return [];
    return prisma.client.findMany({
      where: { clinicId, id: { in: ids } },
      select: { id: true, userId: true },
      take: 500,
    });
  }

  if (filters.mode === "SERVICE" && filters.serviceId) {
    return prisma.client.findMany({
      where: {
        clinicId,
        OR: [
          {
            appointments: {
              some: {
                clinicId,
                serviceId: filters.serviceId,
                ...(filters.subServiceId
                  ? { subServiceId: filters.subServiceId }
                  : {}),
              },
            },
          },
          {
            providedServices: {
              some: {
                ...(filters.subServiceId
                  ? { subServiceId: filters.subServiceId }
                  : { subService: { serviceId: filters.serviceId } }),
              },
            },
          },
        ],
      },
      select: { id: true, userId: true },
      take: 500,
    });
  }

  return prisma.client.findMany({
    where: { clinicId },
    select: { id: true, userId: true },
    take: 500,
  });
}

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
        rejectionReason: null,
        isActive: false,
      },
    });

    revalidatePath("/clinic-dashboard/web-push/system-messages");
    revalidatePath(`/clinic-dashboard/web-push/system-messages/${cleanCategory}`);
    revalidatePath("/admin-dashboard/web-push/templates");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ثبت پیام وب‌پوش سفارشی.",
    };
  }
}

export async function updateClinicCustomWebPushMessageAction(input: {
  templateId: string;
  categoryKey: string;
  title: string;
  body: string;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const cleanTitle = input.title.trim();
    const cleanBody = input.body.trim();
    if (!cleanTitle || !cleanBody) {
      return { success: false, error: "عنوان و متن پیام الزامی است." };
    }

    await prisma.webPushTemplate.updateMany({
      where: { id: input.templateId, clinicId: ctx.clinicId },
      data: {
        title: cleanTitle,
        body: cleanBody,
        approvalStatus: "PendingReview",
        rejectionReason: null,
        isActive: false,
      },
    });

    revalidatePath(`/clinic-dashboard/web-push/system-messages/${input.categoryKey}`);
    revalidatePath("/clinic-dashboard/web-push/system-messages");
    revalidatePath("/admin-dashboard/web-push/templates");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ویرایش پیام سفارشی.",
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

    if (!input.isPlatformDefault) {
      const target = await prisma.webPushTemplate.findFirst({
        where: { id: input.templateId, clinicId: ctx.clinicId },
        select: { id: true, approvalStatus: true },
      });
      if (!target) {
        return { success: false, error: "قالب موردنظر یافت نشد." };
      }
      if (target.approvalStatus === "Rejected") {
        return {
          success: false,
          error: "قالب ردشده قابل فعال‌سازی نیست. ابتدا آن را ویرایش کنید.",
        };
      }
      if (target.approvalStatus !== "Approved") {
        return {
          success: false,
          error: "قالب تا زمان تایید ادمین قابل فعال‌سازی نیست.",
        };
      }
    }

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
          approvalStatus: "Approved",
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
    revalidatePath("/admin-dashboard/web-push/templates");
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
  subServiceId?: string | null;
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
    const subServiceId =
      serviceId && input.subServiceId && input.subServiceId !== "ALL"
        ? input.subServiceId
        : null;

    if (input.beforeEnabled && input.beforeMessageBody.trim()) {
      await prisma.careWebPushTemplate.create({
        data: {
          clinicId: ctx.clinicId,
          serviceId,
          subServiceId,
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
          subServiceId,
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
  targetFilters: BulkTargetFilters;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const title = input.title.trim();
    const messageBody = input.messageBody.trim();
    if (!title || !messageBody) {
      return { success: false, error: "عنوان و متن قالب کمپین الزامی است." };
    }

    const scheduledDate = input.scheduledFor ? new Date(input.scheduledFor) : null;
    const validSchedule =
      scheduledDate && !Number.isNaN(scheduledDate.getTime())
        ? scheduledDate
        : null;

    const cleanFilters: BulkTargetFilters = {
      mode: input.targetFilters?.mode ?? "ALL",
      serviceId:
        input.targetFilters?.mode === "SERVICE"
          ? input.targetFilters.serviceId || null
          : null,
      subServiceId:
        input.targetFilters?.mode === "SERVICE" &&
        input.targetFilters.subServiceId &&
        input.targetFilters.subServiceId !== "ALL"
          ? input.targetFilters.subServiceId
          : null,
      clientIds:
        input.targetFilters?.mode === "SELECTED_CLIENTS"
          ? Array.from(new Set(input.targetFilters.clientIds ?? []))
          : [],
    };

    await prisma.bulkWebPushCampaign.create({
      data: {
        clinicId: ctx.clinicId,
        title,
        messageBody,
        targetUrl: input.targetUrl?.trim() || "/dashboard/inbox",
        scheduledFor: validSchedule,
        targetFilters: JSON.parse(JSON.stringify(cleanFilters)),
        status: validSchedule ? "SCHEDULED" : "DRAFT",
      },
    });

    revalidatePath("/clinic-dashboard/web-push/bulk-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ساخت قالب کمپین وب‌پوش.",
    };
  }
}

export async function sendBulkWebPushCampaignAction(
  campaignId: string
): Promise<{ success: boolean; sentCount?: number; error?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const campaign = await prisma.bulkWebPushCampaign.findFirst({
      where: { id: campaignId, clinicId: ctx.clinicId },
    });

    if (!campaign) {
      return { success: false, error: "کمپین موردنظر یافت نشد." };
    }

    if (campaign.status === "SENT") {
      return { success: false, error: "این کمپین قبلاً ارسال شده است." };
    }

    const filters = parseBulkTargetFilters(campaign.targetFilters);
    const recipients = await resolveBulkRecipients(ctx.clinicId, filters);

    if (recipients.length === 0) {
      return {
        success: false,
        error: "مخاطبی با شرایط انتخاب‌شده برای ارسال یافت نشد.",
      };
    }

    await dispatchBulkClientNotifications({
      clinicId: ctx.clinicId,
      recipients: recipients.map((r) => ({ userId: r.userId, clientId: r.id })),
      type: "GENERAL",
      eventKey: "discountAndOffers",
      title: campaign.title,
      body: campaign.messageBody,
      url: campaign.targetUrl || "/dashboard/inbox",
    });

    await prisma.bulkWebPushCampaign.update({
      where: { id: campaign.id },
      data: {
        status: "SENT",
        sentCount: recipients.length,
      },
    });

    revalidatePath("/clinic-dashboard/web-push/bulk-messages");
    revalidatePath("/clinic-dashboard/web-push/reports");
    return { success: true, sentCount: recipients.length };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ارسال کمپین وب‌پوش.",
    };
  }
}

export async function deleteBulkWebPushCampaignAction(campaignId: string) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.bulkWebPushCampaign.deleteMany({
      where: { id: campaignId, clinicId: ctx.clinicId },
    });

    revalidatePath("/clinic-dashboard/web-push/bulk-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف کمپین.",
    };
  }
}
