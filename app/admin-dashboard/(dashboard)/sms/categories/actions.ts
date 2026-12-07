// app/admin-dashboard/(dashboard)/sms/categories/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";
import type {
  CategoryVariableButton,
  KavenegarTokenSlot,
} from "@/components/admin-dashboard/sms/types";

async function requireSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session_token")?.value;
  if (!token) {
    throw new Error("[خطای سیستم] نشست سوپرادمین معتبر نیست.");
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
    throw new Error("[خطای سیستم] دسترسی سوپرادمین تایید نشد.");
  }

  return session.user;
}

const VALID_SLOTS: KavenegarTokenSlot[] = [
  "token",
  "token2",
  "token3",
  "token10",
  "token20",
];

export async function upsertSmsCategoryAction(input: {
  id?: string;
  key: string;
  title: string;
  description?: string | null;
  buttons: CategoryVariableButton[];
  isActive: boolean;
  sortOrder?: number;
}) {
  try {
    await requireSuperAdmin();

    const cleanTitle = String(input.title || "").trim();
    const cleanKey = String(input.key || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");

    if (!cleanTitle || !cleanKey) {
      return {
        success: false,
        error: "[خطای سیستم] عنوان فارسی و کلید انگلیسی دسته‌بندی الزامی است.",
      };
    }

    const sanitizedButtons: CategoryVariableButton[] = Array.isArray(
      input.buttons
    )
      ? input.buttons
          .map((btn, index) => ({
            id: String(btn.id || `btn-${index + 1}`),
            label: String(btn.label || "").trim(),
            variableKey: String(btn.variableKey || "").trim(),
            tokenSlot: VALID_SLOTS.includes(btn.tokenSlot)
              ? btn.tokenSlot
              : "token",
            isNumeric: Boolean(btn.isNumeric),
            isStaticText: Boolean(btn.isStaticText),
            sampleValue: String(btn.sampleValue || "").trim(),
          }))
          .filter((btn) => btn.label.length > 0 && btn.variableKey.length > 0)
      : [];

    const payload = {
      key: cleanKey,
      title: cleanTitle,
      description: String(input.description || "").trim() || null,
      buttons: sanitizedButtons as never,
      isActive: Boolean(input.isActive),
      sortOrder: Number.isFinite(Number(input.sortOrder))
        ? Number(input.sortOrder)
        : 0,
    };

    if (input.id && !input.id.startsWith("default-cat-")) {
      await prisma.smsMessageCategory.update({
        where: { id: input.id },
        data: payload,
      });
    } else {
      await prisma.smsMessageCategory.upsert({
        where: { key: cleanKey },
        update: payload,
        create: payload,
      });
    }

    revalidatePath("/admin-dashboard/sms/categories");
    revalidatePath(`/admin-dashboard/sms/categories/${cleanKey}`);
    revalidatePath("/admin-dashboard/sms/templates");
    revalidatePath("/clinic-dashboard/sms/system-messages");
    revalidatePath(`/clinic-dashboard/sms/system-messages/${cleanKey}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "[خطای سیستم] خطا در ذخیره دسته‌بندی پیام.",
    };
  }
}

export async function deleteSmsCategoryAction(id: string) {
  try {
    await requireSuperAdmin();

    if (!id.startsWith("default-cat-")) {
      await prisma.smsMessageCategory.deleteMany({ where: { id } });
    }

    revalidatePath("/admin-dashboard/sms/categories");
    revalidatePath("/admin-dashboard/sms/templates");
    revalidatePath("/clinic-dashboard/sms/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "[خطای سیستم] خطا در حذف دسته‌بندی پیام.",
    };
  }
}

export async function assignTemplateToCategoryAction(input: {
  templateId?: string | null;
  templateName: string;
  kavenegarTemplateId?: string | null;
  patternText?: string | null;
  sendMethod?: 1 | 2;
  categoryKey: string;
}) {
  try {
    await requireSuperAdmin();

    const cleanCategoryKey = String(input.categoryKey || "").trim();
    const cleanTemplateName = String(input.templateName || "").trim();
    if (!cleanCategoryKey || !cleanTemplateName) {
      return {
        success: false,
        error: "[خطای سیستم] انتخاب دسته‌بندی و نام الگو الزامی است.",
      };
    }

    const existing = input.templateId
      ? await prisma.platformSmsTemplate.findUnique({
          where: { id: input.templateId },
        })
      : await prisma.platformSmsTemplate.findFirst({
          where: { templateName: cleanTemplateName },
        });

    if (existing) {
      await prisma.platformSmsTemplate.update({
        where: { id: existing.id },
        data: {
          eventCategory: cleanCategoryKey,
          kavenegarTemplateId:
            input.kavenegarTemplateId ?? existing.kavenegarTemplateId,
        },
      });
    } else {
      const safeKey = `kv_${cleanTemplateName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")}_${Date.now().toString().slice(-4)}`;
      await prisma.platformSmsTemplate.create({
        data: {
          key: safeKey,
          title: cleanTemplateName,
          templateName: cleanTemplateName,
          kavenegarTemplateId: input.kavenegarTemplateId || null,
          eventCategory: cleanCategoryKey,
          sendMethod: input.sendMethod === 2 ? 2 : 1,
          approvalStatus: "Approved",
          patternText: (input.patternText || "%token").trim(),
          isActive: true,
        },
      });
    }

    revalidatePath("/admin-dashboard/sms/categories");
    revalidatePath(`/admin-dashboard/sms/categories/${cleanCategoryKey}`);
    revalidatePath("/admin-dashboard/sms/templates");
    revalidatePath("/clinic-dashboard/sms/system-messages");
    revalidatePath(`/clinic-dashboard/sms/system-messages/${cleanCategoryKey}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "[خطای سیستم] خطا در اتصال الگو به دسته‌بندی.",
    };
  }
}

export async function unassignTemplateFromCategoryAction(input: {
  templateId?: string | null;
  templateName?: string | null;
  categoryKey?: string | null;
}) {
  try {
    await requireSuperAdmin();

    const cleanId = String(input.templateId || "").trim();
    const cleanName = String(input.templateName || "").trim();

    if (!cleanId && !cleanName) {
      return {
        success: false,
        error: "[خطای سیستم] شناسه یا نام الگو برای جدا کردن از دسته مشخص نیست.",
      };
    }

    if (cleanId && !cleanId.startsWith("default-tpl-")) {
      await prisma.platformSmsTemplate.updateMany({
        where: { id: cleanId },
        data: { eventCategory: "UNASSIGNED" },
      });
    } else if (cleanName) {
      await prisma.platformSmsTemplate.updateMany({
        where: { templateName: cleanName },
        data: { eventCategory: "UNASSIGNED" },
      });
    }

    revalidatePath("/admin-dashboard/sms/categories");
    if (input.categoryKey) {
      revalidatePath(`/admin-dashboard/sms/categories/${input.categoryKey}`);
      revalidatePath(`/clinic-dashboard/sms/system-messages/${input.categoryKey}`);
    }
    revalidatePath("/admin-dashboard/sms/templates");
    revalidatePath("/clinic-dashboard/sms/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "[خطای سیستم] خطا در حذف الگو از دسته‌بندی.",
    };
  }
}
