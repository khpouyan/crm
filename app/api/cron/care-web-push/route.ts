import { NextRequest, NextResponse } from "next/server";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { dispatchClientNotification } from "@/lib/integrations/notifications/dispatcher";
import { renderWebPushTemplate } from "@/lib/domain/web-push/templates";

export const dynamic = "force-dynamic";

const TEHRAN_OFFSET_MS = 3.5 * 3600_000; // +03:30 (no DST)
const WINDOW_HALF_MS = 20 * 60_000; // ±20 دقیقه برای پوشش مطمئن کرون‌های ۱۵ دقیقه‌ای

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return process.env.NODE_ENV !== "production";
  return (
    req.headers.get("authorization") === `Bearer ${secret}` ||
    req.nextUrl.searchParams.get("secret") === secret
  );
}

/**
 * تبدیل تاریخ (UTC midnight) + ساعت "HH:MM" به timestamp دقیق به وقت تهران (+03:30)
 */
function combineDateAndTimeTehran(date: Date, timeStr?: string | null): Date {
  const [hhRaw, mmRaw] = (timeStr || "00:00").split(":");
  const hh = Number.isFinite(Number(hhRaw)) ? Number(hhRaw) : 0;
  const mm = Number.isFinite(Number(mmRaw)) ? Number(mmRaw) : 0;

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  // نیمه‌شب UTC آن روز منهای آفست تهران = نیمه‌شب تهران به UTC
  const utcMs = Date.UTC(year, month, day, hh, mm, 0, 0) - TEHRAN_OFFSET_MS;
  return new Date(utcMs);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const nowMs = now.getTime();

    const templates = await prisma.careWebPushTemplate.findMany({
      where: { isActive: true },
      include: {
        clinic: { select: { id: true, name: true } },
        service: { select: { title: true } },
        subService: { select: { title: true } },
      },
      take: 200,
    });

    let sent = 0;
    let skippedDuplicate = 0;
    let scanned = 0;

    for (const tpl of templates) {
      const offsetMs = Math.max(0, tpl.offsetHours) * 3600_000;

      if (tpl.triggerType === "BEFORE_VISIT") {
        // نوبت‌هایی که شروع‌شان در بازه [now + offset - 20m, now + offset + 20m] است
        const targetStartMs = nowMs + offsetMs;
        const dateSearchFrom = new Date(targetStartMs - 24 * 3600_000);
        const dateSearchTo = new Date(targetStartMs + 24 * 3600_000);

        const appts = await prisma.appointment.findMany({
          where: {
            clinicId: tpl.clinicId,
            ...(tpl.serviceId ? { serviceId: tpl.serviceId } : {}),
            ...(tpl.subServiceId ? { subServiceId: tpl.subServiceId } : {}),
            status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
            date: { gte: dateSearchFrom, lte: dateSearchTo },
          },
          include: {
            client: { select: { id: true, userId: true, fullName: true } },
            service: { select: { title: true } },
            subService: { select: { title: true } },
          },
          take: 200,
        });

        for (const appt of appts) {
          scanned += 1;

          // اگر برای این زیرسرویس قالب اختصاصی فعال وجود دارد و قالب فعلی سطح سرویس است، رد شود
          if (!tpl.subServiceId && appt.subServiceId) {
            const hasSpecificOverride = templates.some(
              (other) =>
                other.id !== tpl.id &&
                other.clinicId === tpl.clinicId &&
                other.triggerType === tpl.triggerType &&
                other.subServiceId === appt.subServiceId
            );
            if (hasSpecificOverride) continue;
          }

          const apptStart = combineDateAndTimeTehran(appt.date, appt.startTime);
          const diffFromTarget = Math.abs(apptStart.getTime() - targetStartMs);
          if (diffFromTarget > WINDOW_HALF_MS) continue;

          const dedupeKey = `care:${tpl.id}:appt:${appt.id}:BEFORE_VISIT`;
          const existing = await prisma.clientNotification.findFirst({
            where: {
              clinicId: tpl.clinicId,
              userId: appt.client.userId,
              metadata: { path: ["careDedupeKey"], equals: dedupeKey },
            },
            select: { id: true },
          });

          if (existing) {
            skippedDuplicate += 1;
            continue;
          }

          const body = renderWebPushTemplate(tpl.messageBody, {
            clinicName: tpl.clinic.name,
            clientName: appt.client.fullName || "مراجع",
            serviceTitle: appt.subService?.title
              ? `${appt.service.title} (${appt.subService.title})`
              : appt.service.title,
          });

          await dispatchClientNotification({
            userId: appt.client.userId,
            clinicId: tpl.clinicId,
            clientId: appt.client.id,
            type: "GENERAL",
            eventKey: "appointmentReminder",
            title: tpl.title,
            body,
            url: `/dashboard/clinics/${tpl.clinicId}?tab=appointments`,
            metadata: { careDedupeKey: dedupeKey },
          });
          sent += 1;
        }
      } else {
        // AFTER_VISIT: اولویت با زمان واقعی انجام خدمت (ProvidedService.performedAt)
        const targetPerformedMs = nowMs - offsetMs;
        const from = new Date(targetPerformedMs - WINDOW_HALF_MS);
        const to = new Date(targetPerformedMs + WINDOW_HALF_MS);

        const providedServices = await prisma.providedService.findMany({
          where: {
            clinicId: tpl.clinicId,
            performedAt: { gte: from, lte: to },
            ...(tpl.subServiceId
              ? { subServiceId: tpl.subServiceId }
              : tpl.serviceId
                ? { subService: { serviceId: tpl.serviceId } }
                : {}),
          },
          include: {
            client: { select: { id: true, userId: true, fullName: true } },
            subService: {
              select: {
                id: true,
                title: true,
                serviceId: true,
                service: { select: { title: true } },
              },
            },
          },
          take: 200,
        });

        for (const ps of providedServices) {
          scanned += 1;

          if (!tpl.subServiceId && ps.subServiceId) {
            const hasSpecificOverride = templates.some(
              (other) =>
                other.id !== tpl.id &&
                other.clinicId === tpl.clinicId &&
                other.triggerType === "AFTER_VISIT" &&
                other.subServiceId === ps.subServiceId
            );
            if (hasSpecificOverride) continue;
          }

          const dedupeKey = `care:${tpl.id}:ps:${ps.id}:AFTER_VISIT`;
          const existing = await prisma.clientNotification.findFirst({
            where: {
              clinicId: tpl.clinicId,
              userId: ps.client.userId,
              metadata: { path: ["careDedupeKey"], equals: dedupeKey },
            },
            select: { id: true },
          });

          if (existing) {
            skippedDuplicate += 1;
            continue;
          }

          const body = renderWebPushTemplate(tpl.messageBody, {
            clinicName: tpl.clinic.name,
            clientName: ps.client.fullName || "مراجع",
            serviceTitle: `${ps.subService.service.title} (${ps.subService.title})`,
          });

          await dispatchClientNotification({
            userId: ps.client.userId,
            clinicId: tpl.clinicId,
            clientId: ps.client.id,
            type: "GENERAL",
            eventKey: "appointmentReminder",
            title: tpl.title,
            body,
            url: `/dashboard/clinics/${tpl.clinicId}?tab=services`,
            metadata: { careDedupeKey: dedupeKey },
          });
          sent += 1;
        }
      }
    }

    return NextResponse.json({
      success: true,
      templatesCount: templates.length,
      scanned,
      sent,
      skippedDuplicate,
    });
  } catch (err) {
    console.error("Cron care-web-push error:", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
