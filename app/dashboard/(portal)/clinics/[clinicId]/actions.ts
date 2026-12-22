"use server";

import { revalidatePath } from "next/cache";
import {
  AppointmentBookingSource,
  AppointmentStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { toPersianDigits } from "@/lib/localization/persian-date";
import { formatJalali } from "@/lib/localization/jalali";
import {
  evaluateAppointmentSlot,
  findAvailableSlotsForDate,
  resolveCalendarDate,
  type AvailableSlotSuggestion,
} from "@/lib/domain/scheduling/availability";
import { parseAppointmentReminderSettings } from "@/lib/domain/client-portal/web-push-config";
import { dispatchClientNotification } from "@/lib/integrations/notifications/dispatcher";

const MIN_TOPUP_TOMAN = 10_000;
const MAX_TOPUP_TOMAN = 100_000_000;

export async function sandboxTopupClinicWalletAction(params: {
  clinicId: string;
  amount: number;
  outcome: "SUCCESS" | "FAILED";
}): Promise<{
  success: boolean;
  error?: string;
  newBalance?: number;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const amount = Math.floor(Number(params.amount));
    if (!Number.isFinite(amount) || amount < MIN_TOPUP_TOMAN) {
      return {
        success: false,
        error: `حداقل مبلغ شارژ کیف پول ${toPersianDigits(
          MIN_TOPUP_TOMAN.toLocaleString("en-US")
        )} تومان است.`,
      };
    }

    if (amount > MAX_TOPUP_TOMAN) {
      return {
        success: false,
        error: `حداکثر مبلغ شارژ در هر تراکنش ${toPersianDigits(
          MAX_TOPUP_TOMAN.toLocaleString("en-US")
        )} تومان است.`,
      };
    }

    const client = await prisma.client.findUnique({
      where: {
        userId_clinicId: {
          userId: user.id,
          clinicId: params.clinicId,
        },
      },
      select: {
        id: true,
        clinicId: true,
        walletBalance: true,
        clinic: { select: { name: true } },
      },
    });

    if (!client) {
      return { success: false, error: "پرونده شما در این کلینیک یافت نشد." };
    }

    if (params.outcome === "FAILED") {
      return {
        success: false,
        error:
          "پرداخت در درگاه آزمایشی (Sandbox) ناموفق بود. مبلغی به کیف پول اضافه نشد.",
      };
    }

    const notifTitle = "کیف پول شما شارژ شد";
    const notifBody = `مبلغ ${toPersianDigits(
      amount.toLocaleString("en-US")
    )} تومان به کیف پول شما در «${client.clinic.name}» اضافه شد.`;

    const updatedClient = await prisma.$transaction(async (tx) => {
      const updated = await tx.client.update({
        where: { id: client.id },
        data: {
          walletBalance: { increment: amount },
        },
        select: { walletBalance: true },
      });

      await tx.walletTransaction.create({
        data: {
          clientId: client.id,
          type: "CREDIT",
          source: "PORTAL_TOPUP",
          amount,
          paymentMethod: "ONLINE_SANDBOX",
          description: "شارژ آنلاین کیف پول از پرتال مراجعین (درگاه آزمایشی)",
        },
      });

      await tx.clientNotification.create({
        data: {
          clinicId: client.clinicId,
          clientId: client.id,
          userId: user.id,
          type: "WALLET",
          title: notifTitle,
          body: notifBody,
        },
      });

      return updated;
    });

    await dispatchClientNotification({
      userId: user.id,
      clinicId: client.clinicId,
      clientId: client.id,
      type: "WALLET",
      eventKey: "walletTransactions",
      title: notifTitle,
      body: notifBody,
      url: `/dashboard/clinics/${params.clinicId}?tab=wallet`,
      channels: ["WEB_PUSH"],
      skipInAppCreate: true,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/clinics");
    revalidatePath(`/dashboard/clinics/${params.clinicId}`);

    return {
      success: true,
      newBalance: updatedClient.walletBalance,
    };
  } catch (err) {
    console.error("sandboxTopupClinicWalletAction error:", err);
    return {
      success: false,
      error: "خطا در شارژ کیف پول. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function getClientAvailableSlotsAction(params: {
  clinicId: string;
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null;
  dateIso: string;
}): Promise<{
  success: boolean;
  slots?: AvailableSlotSuggestion[];
  blockingReasons?: string[];
  error?: string;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const client = await prisma.client.findUnique({
      where: {
        userId_clinicId: { userId: user.id, clinicId: params.clinicId },
      },
      select: { id: true },
    });

    if (!client) {
      return { success: false, error: "دسترسی به این کلینیک مجاز نیست." };
    }

    const result = await findAvailableSlotsForDate({
      clinicId: params.clinicId,
      serviceId: params.serviceId,
      subServiceId:
        params.subServiceId && params.subServiceId !== "NONE"
          ? params.subServiceId
          : null,
      therapistId:
        params.therapistId && params.therapistId !== "NONE"
          ? params.therapistId
          : null,
      dateInput: new Date(params.dateIso),
      includeConditionalOnCall: true,
    });

    return {
      success: true,
      slots: result.slots,
      blockingReasons: result.blockingReasons,
    };
  } catch (err) {
    console.error("getClientAvailableSlotsAction error:", err);
    return {
      success: false,
      error: "خطا در دریافت زمان‌های خالی. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function bookClientAppointmentAction(params: {
  clinicId: string;
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null;
  spaceId?: string | null;
  dateIso: string;
  startTime: string;
  notes?: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const client = await prisma.client.findUnique({
      where: {
        userId_clinicId: {
          userId: user.id,
          clinicId: params.clinicId,
        },
      },
      select: {
        id: true,
        clinicId: true,
        clinic: { select: { name: true } },
      },
    });

    if (!client) {
      return { success: false, error: "پرونده شما در این کلینیک یافت نشد." };
    }

    const resolvedDate = resolveCalendarDate(new Date(params.dateIso));
    if (!resolvedDate) {
      return { success: false, error: "تاریخ انتخاب‌شده معتبر نیست." };
    }

    const cleanSubServiceId =
      params.subServiceId && params.subServiceId !== "NONE"
        ? params.subServiceId
        : null;
    const cleanTherapistId =
      params.therapistId && params.therapistId !== "NONE"
        ? params.therapistId
        : null;
    const cleanSpaceId =
      params.spaceId && params.spaceId !== "NONE" ? params.spaceId : null;

    const evalRes = await evaluateAppointmentSlot({
      clinicId: params.clinicId,
      clientId: client.id,
      serviceId: params.serviceId,
      subServiceId: cleanSubServiceId,
      therapistId: cleanTherapistId,
      spaceId: cleanSpaceId,
      dateInput: resolvedDate.utcMidnight,
      startTime: params.startTime,
      bookingSource: AppointmentBookingSource.AUTO,
    });

    if (!evalRes.valid || !evalRes.computed || !evalRes.timing) {
      return {
        success: false,
        error:
          evalRes.reasons[0] ||
          "زمان انتخاب‌شده دیگر در دسترس نیست. لطفاً ساعت دیگری انتخاب کنید.",
      };
    }

    const notifTitle = "درخواست نوبت شما ثبت شد";
    const notifBody = `نوبت شما برای تاریخ ${toPersianDigits(
      resolvedDate.jalaliDisplay
    )} ساعت ${toPersianDigits(
      evalRes.computed.startTime
    )} ثبت شد و در انتظار تایید کلینیک است.`;

    await prisma.$transaction(async (tx) => {
      await tx.appointment.create({
        data: {
          clinicId: params.clinicId,
          clientId: client.id,
          serviceId: params.serviceId,
          subServiceId: cleanSubServiceId,
          therapistId: cleanTherapistId,
          spaceId: evalRes.resolvedSpaceId,
          bookingSource: AppointmentBookingSource.AUTO,
          channel: "CLIENT_PORTAL",
          status: AppointmentStatus.PENDING,
          date: resolvedDate.utcMidnight,
          arrivalTime: evalRes.computed!.arrivalTime,
          startTime: evalRes.computed!.startTime,
          endTime: evalRes.computed!.endTime,
          blockEndTime: evalRes.computed!.blockEndTime,
          timingMode: evalRes.timing!.timingMode,
          prepBeforeMinutes: evalRes.timing!.prepBeforeMinutes,
          durationMinutes: evalRes.timing!.durationMinutes,
          stage1Minutes: evalRes.timing!.stage1Minutes,
          freeGapMinutes: evalRes.timing!.freeGapMinutes,
          stage2Minutes: evalRes.timing!.stage2Minutes,
          restAfterMinutes: evalRes.timing!.restAfterMinutes,
          requiresPrivacy: evalRes.timing!.requiresPrivacy,
          notes: params.notes?.trim() || null,
        },
      });

      await tx.clientNotification.create({
        data: {
          clinicId: params.clinicId,
          clientId: client.id,
          userId: user.id,
          type: "APPOINTMENT",
          title: notifTitle,
          body: notifBody,
        },
      });
    });

    await dispatchClientNotification({
      userId: user.id,
      clinicId: params.clinicId,
      clientId: client.id,
      type: "APPOINTMENT",
      eventKey: "appointmentBooked",
      title: notifTitle,
      body: notifBody,
      url: `/dashboard/clinics/${params.clinicId}?tab=appointments`,
      channels: ["WEB_PUSH"],
      skipInAppCreate: true,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/clinics/${params.clinicId}`);
    revalidatePath("/clinic-dashboard/calendar");

    return { success: true };
  } catch (err) {
    console.error("bookClientAppointmentAction error:", err);
    return {
      success: false,
      error: "خطا در ثبت نوبت. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function replaceAppointmentWithNewBookingAction(params: {
  clinicId: string;
  oldAppointmentId: string;
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null;
  dateIso: string;
  startTime: string;
  reason?: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const oldAppt = await prisma.appointment.findFirst({
      where: {
        id: params.oldAppointmentId,
        clinicId: params.clinicId,
        client: { userId: user.id },
      },
      select: {
        id: true,
        clientId: true,
        clinicId: true,
        date: true,
        startTime: true,
        status: true,
        service: { select: { title: true } },
        client: { select: { fullName: true } },
        clinic: { select: { name: true, clientPortalConfig: true } },
      },
    });

    if (!oldAppt) {
      return { success: false, error: "نوبت قبلی یافت نشد." };
    }

    const portalCfg =
      oldAppt.clinic.clientPortalConfig &&
      typeof oldAppt.clinic.clientPortalConfig === "object" &&
      !Array.isArray(oldAppt.clinic.clientPortalConfig)
        ? (oldAppt.clinic.clientPortalConfig as Record<string, unknown>)
        : {};

    const allowRescheduleRequest =
      portalCfg.allowRescheduleRequest === undefined
        ? true
        : Boolean(portalCfg.allowRescheduleRequest);

    if (!allowRescheduleRequest) {
      return {
        success: false,
        error: "جابه‌جایی نوبت توسط این کلینیک غیرفعال شده است.",
      };
    }

    if (
      oldAppt.status !== AppointmentStatus.PENDING &&
      oldAppt.status !== AppointmentStatus.CONFIRMED
    ) {
      return {
        success: false,
        error: "امکان جابه‌جایی برای این وضعیت نوبت وجود ندارد.",
      };
    }

    const resolvedDate = resolveCalendarDate(new Date(params.dateIso));
    if (!resolvedDate) {
      return { success: false, error: "تاریخ انتخاب‌شده معتبر نیست." };
    }

    const cleanSubServiceId =
      params.subServiceId && params.subServiceId !== "NONE"
        ? params.subServiceId
        : null;
    const cleanTherapistId =
      params.therapistId && params.therapistId !== "NONE"
        ? params.therapistId
        : null;

    const evalRes = await evaluateAppointmentSlot({
      clinicId: params.clinicId,
      clientId: oldAppt.clientId,
      serviceId: params.serviceId,
      subServiceId: cleanSubServiceId,
      therapistId: cleanTherapistId,
      dateInput: resolvedDate.utcMidnight,
      startTime: params.startTime,
      bookingSource: AppointmentBookingSource.AUTO,
      excludeAppointmentId: oldAppt.id,
    });

    if (!evalRes.valid || !evalRes.computed || !evalRes.timing) {
      return {
        success: false,
        error:
          evalRes.reasons[0] ||
          "زمان انتخاب‌شده در دسترس نیست. لطفاً ساعت دیگری انتخاب کنید.",
      };
    }

    const oldJalali = formatJalali(oldAppt.date);
    const newJalali = toPersianDigits(resolvedDate.jalaliDisplay);
    const clientName = oldAppt.client.fullName || "مراجع";

    await prisma.$transaction(async (tx) => {
      const created = await tx.appointment.create({
        data: {
          clinicId: params.clinicId,
          clientId: oldAppt.clientId,
          serviceId: params.serviceId,
          subServiceId: cleanSubServiceId,
          therapistId: cleanTherapistId,
          spaceId: evalRes.resolvedSpaceId,
          bookingSource: AppointmentBookingSource.AUTO,
          channel: "CLIENT_PORTAL",
          status: AppointmentStatus.PENDING,
          date: resolvedDate.utcMidnight,
          arrivalTime: evalRes.computed!.arrivalTime,
          startTime: evalRes.computed!.startTime,
          endTime: evalRes.computed!.endTime,
          blockEndTime: evalRes.computed!.blockEndTime,
          timingMode: evalRes.timing!.timingMode,
          prepBeforeMinutes: evalRes.timing!.prepBeforeMinutes,
          durationMinutes: evalRes.timing!.durationMinutes,
          stage1Minutes: evalRes.timing!.stage1Minutes,
          freeGapMinutes: evalRes.timing!.freeGapMinutes,
          stage2Minutes: evalRes.timing!.stage2Minutes,
          restAfterMinutes: evalRes.timing!.restAfterMinutes,
          requiresPrivacy: evalRes.timing!.requiresPrivacy,
          notes: params.reason?.trim() || null,
        },
        select: { id: true, service: { select: { title: true } } },
      });

      await tx.appointment.delete({ where: { id: oldAppt.id } });

      await tx.clientNotification.create({
        data: {
          clinicId: params.clinicId,
          clientId: oldAppt.clientId,
          userId: user.id,
          type: "RESCHEDULE_LOG",
          title: `جابه‌جایی نوبت توسط ${clientName}`,
          body: `نوبت «${oldAppt.service.title}» از ${oldJalali} ساعت ${toPersianDigits(
            oldAppt.startTime
          )} به ${newJalali} ساعت ${toPersianDigits(
            evalRes.computed!.startTime
          )} منتقل شد.`,
          metadata: {
            kind: "CLIENT_REPLACED_APPOINTMENT",
            clientName,
            oldServiceTitle: oldAppt.service.title,
            oldDate: oldJalali,
            oldStartTime: oldAppt.startTime,
            newAppointmentId: created.id,
            newServiceTitle: created.service.title,
            newDate: newJalali,
            newStartTime: evalRes.computed!.startTime,
            reason: params.reason?.trim() || null,
          } as Prisma.InputJsonValue,
        },
      });
    });

    await dispatchClientNotification({
      userId: user.id,
      clinicId: params.clinicId,
      clientId: oldAppt.clientId,
      type: "APPOINTMENT",
      eventKey: "appointmentReschedule",
      title: "نوبت شما جابه‌جا شد",
      body: `نوبت قبلی شما حذف و نوبت جدید برای ${newJalali} ساعت ${toPersianDigits(
        evalRes.computed.startTime
      )} ثبت شد.`,
      url: `/dashboard/clinics/${params.clinicId}?tab=appointments`,
      channels: ["WEB_PUSH"],
      skipInAppCreate: true,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/clinics/${params.clinicId}`);
    revalidatePath("/clinic-dashboard/calendar");
    revalidatePath("/clinic-dashboard/cancel-reschedule-requests");
    revalidatePath("/clinic-dashboard", "layout");
    return { success: true };
  } catch (err) {
    console.error("replaceAppointmentWithNewBookingAction error:", err);
    return {
      success: false,
      error: "خطا در جابه‌جایی نوبت. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function requestAppointmentRescheduleAction(params: {
  clinicId: string;
  appointmentId: string;
  requestedDateIso: string;
  requestedStartTime: string;
  reason?: string;
}): Promise<{ success: boolean; error?: string }> {
  const appt = await prisma.appointment.findFirst({
    where: { id: params.appointmentId, clinicId: params.clinicId },
    select: { serviceId: true, subServiceId: true, therapistId: true },
  });

  if (!appt) {
    return { success: false, error: "نوبت موردنظر یافت نشد." };
  }

  return replaceAppointmentWithNewBookingAction({
    clinicId: params.clinicId,
    oldAppointmentId: params.appointmentId,
    serviceId: appt.serviceId,
    subServiceId: appt.subServiceId,
    therapistId: appt.therapistId,
    dateIso: params.requestedDateIso,
    startTime: params.requestedStartTime,
    reason: params.reason,
  });
}

export async function confirmClientAppointmentAction(params: {
  clinicId: string;
  appointmentId: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const appointment = await prisma.appointment.findFirst({
      where: {
        id: params.appointmentId,
        clinicId: params.clinicId,
        client: { userId: user.id },
      },
      select: {
        id: true,
        clientId: true,
        status: true,
        date: true,
        startTime: true,
        service: { select: { title: true } },
        clinic: { select: { name: true, clientPortalConfig: true } },
      },
    });

    if (!appointment) {
      return { success: false, error: "نوبت موردنظر یافت نشد." };
    }

    const reminderCfg = parseAppointmentReminderSettings(
      appointment.clinic.clientPortalConfig
    );
    if (!reminderCfg.allowClientConfirm) {
      return {
        success: false,
        error: "امکان تایید حضور برای این کلینیک فعال نیست.",
      };
    }

    if (
      appointment.status !== AppointmentStatus.PENDING &&
      appointment.status !== AppointmentStatus.CONFIRMED
    ) {
      return {
        success: false,
        error: "امکان قطعی کردن برای این وضعیت نوبت وجود ندارد.",
      };
    }

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: AppointmentStatus.CONFIRMED,
        clientConfirmedAt: new Date(),
        clientCancelRequestedAt: null,
        clientCancelReason: null,
      },
    });

    await dispatchClientNotification({
      userId: user.id,
      clinicId: params.clinicId,
      clientId: appointment.clientId,
      type: "APPOINTMENT",
      eventKey: "appointmentUpdated",
      title: "نوبت شما قطعی شد",
      body: `حضور شما برای نوبت «${appointment.service.title}» در تاریخ ${formatJalali(
        appointment.date
      )} ساعت ${toPersianDigits(appointment.startTime)} ثبت و قطعی شد.`,
      url: `/dashboard/clinics/${params.clinicId}?tab=appointments`,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/clinics/${params.clinicId}`);
    revalidatePath("/clinic-dashboard/calendar");
    revalidatePath("/clinic-dashboard/cancel-reschedule-requests");
    revalidatePath("/clinic-dashboard", "layout");
    return { success: true };
  } catch (err) {
    console.error("confirmClientAppointmentAction error:", err);
    return {
      success: false,
      error: "خطا در ثبت تایید حضور. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function requestCancelClientAppointmentAction(params: {
  clinicId: string;
  appointmentId: string;
  reason?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const appointment = await prisma.appointment.findFirst({
      where: {
        id: params.appointmentId,
        clinicId: params.clinicId,
        client: { userId: user.id },
      },
      select: {
        id: true,
        clientId: true,
        status: true,
        date: true,
        startTime: true,
        service: { select: { title: true } },
        clinic: { select: { name: true, clientPortalConfig: true } },
      },
    });

    if (!appointment) {
      return { success: false, error: "نوبت موردنظر یافت نشد." };
    }

    const reminderCfg = parseAppointmentReminderSettings(
      appointment.clinic.clientPortalConfig
    );
    if (!reminderCfg.allowClientCancelRequest) {
      return {
        success: false,
        error: "ثبت درخواست لغو نوبت توسط این کلینیک غیرفعال شده است.",
      };
    }

    if (
      appointment.status !== AppointmentStatus.PENDING &&
      appointment.status !== AppointmentStatus.CONFIRMED
    ) {
      return {
        success: false,
        error: "امکان درخواست لغو برای این وضعیت نوبت وجود ندارد.",
      };
    }

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        clientCancelRequestedAt: new Date(),
        clientCancelReason: params.reason?.trim() || null,
      },
    });

    await dispatchClientNotification({
      userId: user.id,
      clinicId: params.clinicId,
      clientId: appointment.clientId,
      type: "APPOINTMENT",
      eventKey: "appointmentCanceled",
      title: "درخواست لغو نوبت ثبت شد",
      body: `درخواست لغو نوبت «${appointment.service.title}» در تاریخ ${formatJalali(
        appointment.date
      )} ساعت ${toPersianDigits(appointment.startTime)} برای پذیرش ارسال شد.`,
      url: `/dashboard/clinics/${params.clinicId}?tab=appointments`,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/clinics/${params.clinicId}`);
    revalidatePath("/clinic-dashboard/calendar");
    revalidatePath("/clinic-dashboard/cancel-reschedule-requests");
    revalidatePath("/clinic-dashboard", "layout");
    return { success: true };
  } catch (err) {
    console.error("requestCancelClientAppointmentAction error:", err);
    return {
      success: false,
      error: "خطا در ثبت درخواست لغو. لطفاً دوباره تلاش کنید.",
    };
  }
}
