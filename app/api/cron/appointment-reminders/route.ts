import { NextRequest, NextResponse } from "next/server";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { parseAppointmentReminderSettings } from "@/lib/domain/client-portal/web-push-config";
import { dispatchClientNotification } from "@/lib/integrations/notifications/dispatcher";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";

export const dynamic = "force-dynamic";

/**
 * تبدیل تاریخ نوبت (UTC midnight) و ساعت شروع (HH:mm به وقت تهران +03:30) به Date واقعی
 */
function buildTehranAppointmentDateTime(dateUtc: Date, startTime: string): Date | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec((startTime || "").trim());
  if (!match) return null;

  const year = dateUtc.getUTCFullYear();
  const month = String(dateUtc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dateUtc.getUTCDate()).padStart(2, "0");
  const hh = match[1].padStart(2, "0");
  const mm = match[2].padStart(2, "0");

  const dt = new Date(`${year}-${month}-${day}T${hh}:${mm}:00+03:30`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;

  const querySecret = req.nextUrl.searchParams.get("secret");
  return querySecret === secret;
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const todayStartUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1)
    );
    const maxFutureUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 8)
    );

    const candidates = await prisma.appointment.findMany({
      where: {
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
        reminderSentAt: null,
        date: {
          gte: todayStartUtc,
          lte: maxFutureUtc,
        },
      },
      select: {
        id: true,
        clinicId: true,
        clientId: true,
        date: true,
        startTime: true,
        service: { select: { title: true } },
        client: { select: { userId: true } },
        clinic: {
          select: {
            id: true,
            name: true,
            clientPortalConfig: true,
          },
        },
      },
      take: 300,
    });

    let sentCount = 0;

    for (const appt of candidates) {
      const reminderCfg = parseAppointmentReminderSettings(
        appt.clinic.clientPortalConfig
      );
      if (!reminderCfg.enabled) continue;

      const apptDateTime = buildTehranAppointmentDateTime(
        appt.date,
        appt.startTime
      );
      if (!apptDateTime) continue;

      const diffMs = apptDateTime.getTime() - now.getTime();
      const windowMs = reminderCfg.hoursBefore * 60 * 60 * 1000;

      // فقط نوبت‌هایی که هنوز نگذشته‌اند و داخل پنجره یادآوری کلینیک قرار گرفته‌اند
      if (diffMs <= 0 || diffMs > windowMs) continue;

      const jalaliDate = formatJalali(appt.date, { weekday: true });
      const actionHint =
        reminderCfg.allowClientConfirm || reminderCfg.allowClientCancelRequest
          ? " لطفاً برای تایید حضور یا درخواست لغو وارد پرتال شوید."
          : "";

      const channels: Array<"IN_APP" | "WEB_PUSH"> = ["IN_APP"];
      if (reminderCfg.sendViaWebPush) {
        channels.push("WEB_PUSH");
      }

      await dispatchClientNotification({
        userId: appt.client.userId,
        clinicId: appt.clinicId,
        clientId: appt.clientId,
        type: "APPOINTMENT",
        eventKey: "appointmentReminder",
        title: "یادآور نوبت شما",
        body: `نوبت «${appt.service.title}» شما در تاریخ ${jalaliDate} ساعت ${toPersianDigits(
          appt.startTime
        )} است.${actionHint}`,
        url: `/dashboard/clinics/${appt.clinicId}?tab=appointments`,
        channels,
      });

      await prisma.appointment.update({
        where: { id: appt.id },
        data: { reminderSentAt: new Date() },
      });

      sentCount += 1;
    }

    return NextResponse.json({
      success: true,
      scanned: candidates.length,
      sent: sentCount,
    });
  } catch (err) {
    console.error("Cron appointment-reminders error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to process reminders" },
      { status: 500 }
    );
  }
}
