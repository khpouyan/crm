"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import {
  DEFAULT_WEB_PUSH_CATEGORIES,
  type WebPushVariableButton,
} from "@/lib/domain/web-push/templates";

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

export async function seedDefaultWebPushCategoriesAction() {
  try {
    await requireSuperAdmin();

    for (const cat of DEFAULT_WEB_PUSH_CATEGORIES) {
      await prisma.webPushCategory.upsert({
        where: { key: cat.key },
        update: {},
        create: {
          key: cat.key,
          title: cat.title,
          description: cat.description,
          buttons: cat.buttons as unknown as Prisma.InputJsonValue,
          isActive: true,
          sortOrder: cat.sortOrder,
        },
      });
    }

    revalidatePath("/admin-dashboard/web-push/categories");
    revalidatePath("/admin-dashboard/web-push/templates");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ایجاد دسته‌بندی‌های پیش‌فرض.",
    };
  }
}

export async function upsertWebPushCategoryAction(input: {
  id?: string;
  key: string;
  title: string;
  description?: string | null;
  buttons: WebPushVariableButton[];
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
        error: "عنوان فارسی و کلید انگلیسی دسته‌بندی الزامی است.",
      };
    }

    const sanitizedButtons: WebPushVariableButton[] = Array.isArray(
      input.buttons
    )
      ? input.buttons
          .map((btn) => ({
            key: String(btn.key || "")
              .trim()
              .replace(/[^a-zA-Z0-9_]/g, ""),
            label: String(btn.label || "").trim(),
            sample: String(btn.sample || "").trim(),
          }))
          .filter((btn) => btn.key.length > 0 && btn.label.length > 0)
      : [];

    const payload = {
      key: cleanKey,
      title: cleanTitle,
      description: String(input.description || "").trim() || null,
      buttons: sanitizedButtons as unknown as Prisma.InputJsonValue,
      isActive: Boolean(input.isActive),
      sortOrder: Number.isFinite(Number(input.sortOrder))
        ? Number(input.sortOrder)
        : 0,
    };

    if (input.id) {
      await prisma.webPushCategory.update({
        where: { id: input.id },
        data: payload,
      });
    } else {
      await prisma.webPushCategory.upsert({
        where: { key: cleanKey },
        update: payload,
        create: payload,
      });
    }

    revalidatePath("/admin-dashboard/web-push/categories");
    revalidatePath("/admin-dashboard/web-push/templates");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره دسته‌بندی وب‌پوش.",
    };
  }
}

export async function deleteWebPushCategoryAction(id: string) {
  try {
    await requireSuperAdmin();
    await prisma.webPushCategory.delete({ where: { id } });
    revalidatePath("/admin-dashboard/web-push/categories");
    revalidatePath("/admin-dashboard/web-push/templates");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف دسته‌بندی.",
    };
  }
}

export async function upsertAdminWebPushTemplateAction(input: {
  id?: string;
  categoryKey: string;
  title: string;
  body: string;
  approvalStatus: "Approved" | "PendingReview" | "Rejected";
  rejectionReason?: string | null;
  isActive: boolean;
}) {
  try {
    await requireSuperAdmin();

    const cleanTitle = String(input.title || "").trim();
    const cleanBody = String(input.body || "").trim();
    const cleanCategory = String(input.categoryKey || "").trim();

    if (!cleanTitle || !cleanBody || !cleanCategory) {
      return {
        success: false,
        error: "دسته‌بندی، عنوان و متن پیام وب‌پوش الزامی است.",
      };
    }

    const isRejected = input.approvalStatus === "Rejected";
    const reason = isRejected
      ? String(input.rejectionReason || "").trim() || "مورد تایید نبود."
      : null;

    if (input.id) {
      await prisma.webPushTemplate.update({
        where: { id: input.id },
        data: {
          categoryKey: cleanCategory,
          title: cleanTitle,
          body: cleanBody,
          approvalStatus: input.approvalStatus,
          rejectionReason: reason,
          isActive: isRejected ? false : Boolean(input.isActive),
        },
      });
    } else {
      const uniqueKey = `wp_${cleanCategory.toLowerCase()}_${Date.now().toString(36)}`;
      await prisma.webPushTemplate.create({
        data: {
          key: uniqueKey,
          categoryKey: cleanCategory,
          title: cleanTitle,
          body: cleanBody,
          approvalStatus: input.approvalStatus,
          rejectionReason: reason,
          isActive: isRejected ? false : Boolean(input.isActive),
        },
      });
    }

    revalidatePath("/admin-dashboard/web-push/templates");
    revalidatePath("/admin-dashboard/web-push/categories");
    revalidatePath("/clinic-dashboard/web-push/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره الگوی وب‌پوش.",
    };
  }
}

export async function updateWebPushTemplateApprovalAction(
  id: string,
  approvalStatus: "Approved" | "Rejected",
  rejectionReason?: string | null
) {
  try {
    await requireSuperAdmin();

    const isRejected = approvalStatus === "Rejected";
    const reason = isRejected
      ? String(rejectionReason || "").trim() || "مورد تایید نبود."
      : null;

    await prisma.webPushTemplate.update({
      where: { id },
      data: {
        approvalStatus,
        rejectionReason: reason,
        ...(isRejected ? { isActive: false } : {}),
      },
    });

    revalidatePath("/admin-dashboard/web-push/templates");
    revalidatePath("/clinic-dashboard/web-push/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت تایید.",
    };
  }
}

export async function deleteAdminWebPushTemplateAction(id: string) {
  try {
    await requireSuperAdmin();
    await prisma.webPushTemplate.delete({ where: { id } });
    revalidatePath("/admin-dashboard/web-push/templates");
    revalidatePath("/clinic-dashboard/web-push/system-messages");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف الگوی وب‌پوش.",
    };
  }
}
