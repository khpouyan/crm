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

export async function createClientFromBookingRequestAction(
  requestId: string
): Promise<{
  success: boolean;
  error?: string;
  clientId?: string;
  fileNumber?: number | null;
  alreadyExisted?: boolean;
}> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const canCreateClient =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "patients.create") ||
      hasPermission(ctx.clinicUser, "appointments.create");

    if (!canCreateClient) {
      return {
        success: false,
        error: "شما مجوز تشکیل پرونده مراجع جدید را ندارید.",
      };
    }

    const req = await prisma.bookingRequest.findFirst({
      where: { id: requestId, clinicId: ctx.clinicId },
    });
    if (!req) {
      return { success: false, error: "درخواست مورد نظر یافت نشد." };
    }

    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: {
        fileNumberAutoEnabled: true,
        fileNumberStartFrom: true,
      },
    });

    const result = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { phone: req.phone } });

      // بررسی عدم تداخل کد ملی با کاربر دیگر
      let safeNationalId: string | null = req.nationalId;
      if (safeNationalId) {
        const natOwner = await tx.user.findUnique({
          where: { nationalId: safeNationalId },
          select: { id: true },
        });
        if (natOwner && (!user || natOwner.id !== user.id)) {
          safeNationalId = null;
        }
      }

      if (!user) {
        user = await tx.user.create({
          data: {
            phone: req.phone,
            fullName: req.fullName,
            nationalId: safeNationalId,
            gender: req.gender,
            birthDate: req.birthDate,
          },
        });
      } else {
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            fullName: user.fullName || req.fullName,
            ...(safeNationalId && !user.nationalId
              ? { nationalId: safeNationalId }
              : {}),
            ...(req.gender && !user.gender ? { gender: req.gender } : {}),
            ...(req.birthDate && !user.birthDate
              ? { birthDate: req.birthDate }
              : {}),
          },
        });
      }

      let client = await tx.client.findUnique({
        where: { userId_clinicId: { userId: user.id, clinicId: ctx.clinicId } },
      });

      let alreadyExisted = false;

      if (!client) {
        let nextFileNumber: number | null = null;
        if (clinic?.fileNumberAutoEnabled) {
          const maxRow = await tx.client.findFirst({
            where: { clinicId: ctx.clinicId },
            orderBy: { fileNumber: { sort: "desc", nulls: "last" } },
            select: { fileNumber: true },
          });
          nextFileNumber = Math.max(
            (maxRow?.fileNumber ?? 0) + 1,
            clinic.fileNumberStartFrom || 1001
          );
        }

        client = await tx.client.create({
          data: {
            clinicId: ctx.clinicId,
            userId: user.id,
            fullName: req.fullName,
            fileNumber: nextFileNumber,
            gender: req.gender,
            birthDate: req.birthDate,
            referralSource: "نوبت‌دهی آنلاین (درخواست منشی)",
            notes: req.notes || null,
          },
        });
      } else {
        alreadyExisted = true;
      }

      await tx.bookingRequest.update({
        where: { id: req.id },
        data: { clientId: client.id },
      });

      return {
        clientId: client.id,
        fileNumber: client.fileNumber,
        alreadyExisted,
      };
    });

    revalidatePath(REQUESTS_PATH);
    revalidatePath("/clinic-dashboard/clients");
    return {
      success: true,
      clientId: result.clientId,
      fileNumber: result.fileNumber,
      alreadyExisted: result.alreadyExisted,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در تشکیل پرونده برای مراجع.",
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
