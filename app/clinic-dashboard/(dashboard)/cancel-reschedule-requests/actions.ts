"use server";

import { revalidatePath } from "next/cache";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";

export async function approveCancelRequestAction(
  appointmentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const canManage =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "appointments.edit");
    if (!canManage) {
      return { success: false, error: "مجوز لغو نوبت را ندارید." };
    }

    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: ctx.clinicId },
      select: { id: true, clientId: true, client: { select: { userId: true } } },
    });

    if (!appt) {
      return { success: false, error: "نوبت یافت نشد." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.appointment.update({
        where: { id: appt.id },
        data: {
          status: AppointmentStatus.CANCELED,
          cancellationReason: "تایید درخواست لغو مراجع توسط پذیرش",
          clientCancelRequestedAt: null,
        },
      });

      await tx.clientNotification.create({
        data: {
          clinicId: ctx.clinicId,
          clientId: appt.clientId,
          userId: appt.client.userId,
          type: "APPOINTMENT",
          title: "درخواست لغو نوبت تایید شد",
          body: "درخواست لغو نوبت شما توسط پذیرش کلینیک تایید و نوبت لغو شد.",
        },
      });
    });

    revalidatePath("/clinic-dashboard/cancel-reschedule-requests");
    revalidatePath("/clinic-dashboard/calendar");
    revalidatePath("/clinic-dashboard", "layout");
    return { success: true };
  } catch (err) {
    console.error("approveCancelRequestAction error:", err);
    return { success: false, error: "خطا در تایید لغو نوبت." };
  }
}

export async function dismissCancelRequestAction(
  appointmentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

    const canManage =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "appointments.edit");
    if (!canManage) {
      return { success: false, error: "مجوز ویرایش نوبت را ندارید." };
    }

    await prisma.appointment.updateMany({
      where: { id: appointmentId, clinicId: ctx.clinicId },
      data: {
        clientCancelRequestedAt: null,
        clientCancelReason: null,
      },
    });

    revalidatePath("/clinic-dashboard/cancel-reschedule-requests");
    revalidatePath("/clinic-dashboard", "layout");
    return { success: true };
  } catch (err) {
    console.error("dismissCancelRequestAction error:", err);
    return { success: false, error: "خطا در رد درخواست لغو." };
  }
}
