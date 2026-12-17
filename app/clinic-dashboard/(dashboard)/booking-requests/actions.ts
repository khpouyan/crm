"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";

const REQUESTS_PATH = "/clinic-dashboard/booking-requests";

const VALID_STATUSES = new Set([
  "PENDING",
  "CONTACTED",
  "SCHEDULED",
  "CANCELED",
]);

function canManageBookingRequests(
  ctx: NonNullable<Awaited<ReturnType<typeof getCurrentClinicContext>>>
) {
  return (
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "appointments.view") ||
    hasPermission(ctx.clinicUser, "appointments.create") ||
    hasPermission(ctx.clinicUser, "appointments.edit")
  );
}

export async function updateBookingRequestAction(input: {
  id: string;
  status?: string;
  secretaryNote?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
    if (!canManageBookingRequests(ctx)) {
      return {
        success: false,
        error: "شما مجوز مدیریت درخواست‌های نوبت‌دهی را ندارید.",
      };
    }

    const existing = await prisma.bookingRequest.findFirst({
      where: { id: input.id, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!existing) {
      return { success: false, error: "درخواست مورد نظر یافت نشد." };
    }

    await prisma.bookingRequest.update({
      where: { id: existing.id },
      data: {
        ...(input.status && VALID_STATUSES.has(input.status)
          ? { status: input.status }
          : {}),
        ...(input.secretaryNote !== undefined
          ? { secretaryNote: input.secretaryNote.trim() || null }
          : {}),
      },
    });

    revalidatePath(REQUESTS_PATH);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در به‌روزرسانی درخواست نوبت‌دهی.",
    };
  }
}

export async function deleteBookingRequestAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
    if (!canManageBookingRequests(ctx)) {
      return {
        success: false,
        error: "شما مجوز حذف درخواست نوبت‌دهی را ندارید.",
      };
    }

    const existing = await prisma.bookingRequest.findFirst({
      where: { id, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!existing) {
      return { success: false, error: "درخواست مورد نظر یافت نشد." };
    }

    await prisma.bookingRequest.delete({ where: { id: existing.id } });

    revalidatePath(REQUESTS_PATH);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف درخواست.",
    };
  }
}
