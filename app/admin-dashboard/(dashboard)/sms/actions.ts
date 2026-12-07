// app/admin-dashboard/(dashboard)/sms/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";
import type { SmsApprovalStatus } from "@/components/admin-dashboard/sms/types";

async function requireSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session_token")?.value;
  if (!token) {
    throw new Error("نشست سوپرادمین معتبر نیست.");
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: { systemAdmins: true },
      },
    },
  });

  if (
    !session ||
    session.expiresAt < new Date() ||
    !session.user?.systemAdmins?.length
  ) {
    throw new Error("دسترسی سوپرادمین تایید نشد.");
  }

  return session.user;
}

export async function saveAdminSmsSettingsAction(input: {
  defaultSourceType: 0 | 1;
  defaultFallBackMethod: 0 | 1 | 2 | 3;
  clinicSmsUnitPriceRial: number;
  clinicVoicePriceRial: number;
  webhookSecret?: string;
}) {
  try {
    await requireSuperAdmin();

    const existing = await prisma.adminSmsSetting.findFirst();
    const data = {
      defaultSourceType: input.defaultSourceType === 1 ? 1 : 0,
      defaultFallBackMethod: [0, 1, 2, 3].includes(input.defaultFallBackMethod)
        ? input.defaultFallBackMethod
        : 0,
      clinicSmsUnitPriceRial: Math.max(0, Number(input.clinicSmsUnitPriceRial) || 0),
      clinicVoicePriceRial: Math.max(0, Number(input.clinicVoicePriceRial) || 0),
      webhookSecret: input.webhookSecret?.trim() || null,
    };

    if (existing) {
      await prisma.adminSmsSetting.update({
        where: { id: existing.id },
        data,
      });
    } else {
      await prisma.adminSmsSetting.create({ data });
    }

    revalidatePath("/admin-dashboard/sms");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات پیامک.",
    };
  }
}

export async function upsertAdminSmsTemplateAction(input: {
  id?: string;
  key: string;
  title: string;
  templateName: string;
  eventCategory: string;
  sourceType: 0 | 1;
  sendMethod: 1 | 2;
  fallBackMethod: 0 | 1 | 2 | 3;
  approvalStatus: SmsApprovalStatus;
  patternText: string;
  tokenMapping: Record<string, string>;
  isActive: boolean;
}) {
  try {
    await requireSuperAdmin();

    const cleanKey = input.key
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
    const cleanTitle = input.title.trim();
    const cleanTemplateName = input.templateName.trim();
    const cleanPattern = input.patternText.trim();

    if (!cleanKey || !cleanTitle || !cleanTemplateName || !cleanPattern) {
      return {
        success: false,
        error: "عنوان الگو، نام قالب کاوه‌نگار و متن الگو الزامی است.",
      };
    }

    const payload = {
      key: cleanKey,
      title: cleanTitle,
      templateName: cleanTemplateName,
      eventCategory: input.eventCategory || "APPOINTMENT",
      sourceType: input.sourceType === 1 ? 1 : 0,
      sendMethod: input.sendMethod === 2 ? 2 : 1,
      fallBackMethod: [0, 1, 2, 3].includes(input.fallBackMethod)
        ? input.fallBackMethod
        : 0,
      approvalStatus: input.approvalStatus,
      patternText: cleanPattern,
      tokenMapping: input.tokenMapping as never,
      isActive: Boolean(input.isActive),
    };

    if (input.id) {
      await prisma.platformSmsTemplate.update({
        where: { id: input.id },
        data: payload,
      });
    } else {
      await prisma.platformSmsTemplate.upsert({
        where: { key: cleanKey },
        update: payload,
        create: payload,
      });
    }

    revalidatePath("/admin-dashboard/sms");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره الگوی پیام.",
    };
  }
}

export async function deleteAdminSmsTemplateAction(id: string) {
  try {
    await requireSuperAdmin();
    await prisma.platformSmsTemplate.delete({ where: { id } });
    revalidatePath("/admin-dashboard/sms");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف الگو.",
    };
  }
}

export async function createSmsPackageAction(input: {
  title: string;
  description?: string;
  smsCount: number;
  voiceCallCount: number;
  priceRial: number;
}) {
  try {
    await requireSuperAdmin();

    const title = input.title.trim();
    if (!title) {
      return { success: false, error: "عنوان پکیج الزامی است." };
    }

    await prisma.smsPackage.create({
      data: {
        title,
        description: input.description?.trim() || null,
        smsCount: Math.max(0, Number(input.smsCount) || 0),
        voiceCallCount: Math.max(0, Number(input.voiceCallCount) || 0),
        priceRial: Math.max(0, Number(input.priceRial) || 0),
        isActive: true,
      },
    });

    revalidatePath("/admin-dashboard/sms");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ایجاد پکیج.",
    };
  }
}

export async function upsertSmsWebhookAction(input: {
  id?: string;
  title: string;
  eventType: string;
  url: string;
  isActive: boolean;
  notes?: string;
}) {
  try {
    await requireSuperAdmin();

    const title = input.title.trim();
    const url = input.url.trim();
    if (!title || !url) {
      return { success: false, error: "عنوان و آدرس وب‌هوک الزامی است." };
    }

    const data = {
      title,
      eventType: input.eventType || "INBOUND_SMS",
      url,
      isActive: Boolean(input.isActive),
      notes: input.notes?.trim() || null,
    };

    if (input.id) {
      await prisma.smsWebhookEndpoint.update({
        where: { id: input.id },
        data,
      });
    } else {
      await prisma.smsWebhookEndpoint.create({ data });
    }

    revalidatePath("/admin-dashboard/sms");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره وب‌هوک.",
    };
  }
}

export async function deleteSmsWebhookAction(id: string) {
  try {
    await requireSuperAdmin();
    await prisma.smsWebhookEndpoint.delete({ where: { id } });
    revalidatePath("/admin-dashboard/sms");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف وب‌هوک.",
    };
  }
}
