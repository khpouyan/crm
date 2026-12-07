// app/clinic-dashboard/(dashboard)/sms/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import {
  buildClinicPrefixedTemplateName,
  findDuplicateTokensInText,
} from "@/components/clinic-dashboard/sms/clinic-sms-utils";

const CATEGORY_SETTING_MAP: Record<
  string,
  keyof {
    appointmentBooked: boolean;
    appointmentReminder: boolean;
    appointmentCanceled: boolean;
    appointmentEdited: boolean;
    serviceRegistered: boolean;
    paymentReceived: boolean;
    surveySent: boolean;
    birthdayGreeting: boolean;
    fileRegistered: boolean;
    discountCodeCreated: boolean;
    walletIncreased: boolean;
    walletDecreased: boolean;
  }
> = {
  APPOINTMENT_BOOKED: "appointmentBooked",
  APPOINTMENT: "appointmentBooked",
  APPOINTMENT_REMINDER: "appointmentReminder",
  APPOINTMENT_CANCELED: "appointmentCanceled",
  APPOINTMENT_EDITED: "appointmentEdited",
  APPOINTMENT_RESCHEDULE: "appointmentEdited",
  SERVICE_REGISTERED: "serviceRegistered",
  PAYMENT: "paymentReceived",
  SURVEY: "surveySent",
  BIRTHDAY: "birthdayGreeting",
  FILE_REGISTERED: "fileRegistered",
  DISCOUNT_CODE: "discountCodeCreated",
  WALLET_INCREASED: "walletIncreased",
  WALLET_DECREASED: "walletDecreased",
};

export async function toggleClinicSystemCategoryAction(
  categoryKey: string,
  enabled: boolean
) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const field = CATEGORY_SETTING_MAP[categoryKey];
    if (field) {
      await prisma.clinicSmsSetting.upsert({
        where: { clinicId: ctx.clinicId },
        update: { [field]: Boolean(enabled) },
        create: {
          clinicId: ctx.clinicId,
          [field]: Boolean(enabled),
        },
      });
    }

    revalidatePath("/clinic-dashboard/sms/system-messages");
    revalidatePath(`/clinic-dashboard/sms/system-messages/${categoryKey}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در تغییر وضعیت دسته پیام سیستمی.",
    };
  }
}

export async function createClinicCustomSystemMessageAction(input: {
  categoryKey: string;
  title: string;
  patternText: string;
  sendMethod: 1 | 2;
  activateNow: boolean;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const cleanTitle = String(input.title || "").trim();
    const cleanText = String(input.patternText || "").trim();
    const cleanCategory = String(input.categoryKey || "").trim();

    if (!cleanTitle || !cleanText || !cleanCategory) {
      return {
        success: false,
        error: "عنوان پیام و متن پیام الزامی است.",
      };
    }

    const duplicates = findDuplicateTokensInText(cleanText);
    if (duplicates.length > 0) {
      return {
        success: false,
        error: `در متن پیام از توکن تکراری (${duplicates
          .map((d) => `%${d}`)
          .join(" ، ")}) استفاده شده است. هر توکن فقط یک بار مجاز است.`,
      };
    }

    const baseSlug =
      cleanTitle
        .replace(/[^A-Za-z0-9]/g, "")
        .slice(0, 14) || `Msg${Date.now().toString().slice(-4)}`;
    const kavenegarName = buildClinicPrefixedTemplateName(
      ctx.clinicId,
      baseSlug
    );
    const uniqueKey = `clinic_${ctx.clinicId.replace(
      /[^A-Za-z0-9]/g,
      ""
    )}_${cleanCategory.toLowerCase()}_${Date.now().toString().slice(-5)}`;

    await prisma.platformSmsTemplate.create({
      data: {
        key: uniqueKey,
        title: cleanTitle,
        templateName: kavenegarName,
        clinicIdPrefix: ctx.clinicId,
        eventCategory: cleanCategory,
        sendMethod: input.sendMethod === 2 ? 2 : 1,
        approvalStatus: "PendingReview",
        patternText: cleanText,
        textMessage: input.sendMethod === 1 ? cleanText : null,
        voiceMessage: input.sendMethod === 2 ? cleanText : null,
        isActive: Boolean(input.activateNow),
      },
    });

    revalidatePath("/clinic-dashboard/sms/system-messages");
    revalidatePath(`/clinic-dashboard/sms/system-messages/${cleanCategory}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ثبت پیام سیستمی سفارشی.",
    };
  }
}

export async function setActiveClinicSystemMessageAction(input: {
  categoryKey: string;
  templateId: string;
  isDefaultAdmin?: boolean;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const clinicPrefix = ctx.clinicId;

    await prisma.platformSmsTemplate.updateMany({
      where: {
        eventCategory: input.categoryKey,
        clinicIdPrefix: clinicPrefix,
      },
      data: { isActive: false },
    });

    if (!input.isDefaultAdmin && !input.templateId.startsWith("admin-def-")) {
      await prisma.platformSmsTemplate.updateMany({
        where: {
          id: input.templateId,
          clinicIdPrefix: clinicPrefix,
        },
        data: { isActive: true },
      });
    }

    revalidatePath(`/clinic-dashboard/sms/system-messages/${input.categoryKey}`);
    revalidatePath("/clinic-dashboard/sms/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در فعال‌سازی پیام انتخاب‌شده.",
    };
  }
}

export async function deleteClinicCustomSystemMessageAction(
  templateId: string,
  categoryKey: string
) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    if (templateId.startsWith("admin-def-")) {
      return {
        success: false,
        error: "پیام پیش‌فرض ساخته‌شده توسط ادمین قابل حذف نیست.",
      };
    }

    await prisma.platformSmsTemplate.deleteMany({
      where: {
        id: templateId,
        clinicIdPrefix: ctx.clinicId,
      },
    });

    revalidatePath(`/clinic-dashboard/sms/system-messages/${categoryKey}`);
    revalidatePath("/clinic-dashboard/sms/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف پیام سفارشی.",
    };
  }
}

export async function createCareSmsTemplateAction(input: {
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

    const title = String(input.title || "").trim();
    if (!title) {
      return { success: false, error: "عنوان پیام مراقبتی الزامی است." };
    }

    const serviceId =
      input.serviceId && input.serviceId !== "ALL" ? input.serviceId : null;
    const subServiceId =
      input.subServiceId && input.subServiceId !== "ALL"
        ? input.subServiceId
        : null;

    if (input.beforeEnabled && input.beforeMessageBody.trim()) {
      await prisma.careSmsTemplate.create({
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
      await prisma.careSmsTemplate.create({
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

    revalidatePath("/clinic-dashboard/sms/care-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ثبت پیام مراقبتی.",
    };
  }
}

export async function toggleCareSmsTemplateAction(
  id: string,
  isActive: boolean
) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.careSmsTemplate.updateMany({
      where: { id, clinicId: ctx.clinicId },
      data: { isActive: Boolean(isActive) },
    });

    revalidatePath("/clinic-dashboard/sms/care-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت پیام.",
    };
  }
}

export async function deleteCareSmsTemplateAction(id: string) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.careSmsTemplate.deleteMany({
      where: { id, clinicId: ctx.clinicId },
    });

    revalidatePath("/clinic-dashboard/sms/care-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف پیام مراقبتی.",
    };
  }
}

export async function createBulkSmsCampaignAction(input: {
  title: string;
  messageBody: string;
  scheduledFor?: string | null;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const title = String(input.title || "").trim();
    const messageBody = String(input.messageBody || "").trim();
    if (!title || !messageBody) {
      return { success: false, error: "عنوان و متن پیامک انبوه الزامی است." };
    }

    await prisma.bulkSmsCampaign.create({
      data: {
        clinicId: ctx.clinicId,
        title,
        messageBody,
        scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : null,
        status: "SCHEDULED",
      },
    });

    revalidatePath("/clinic-dashboard/sms/bulk-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ثبت پیامک انبوه.",
    };
  }
}
