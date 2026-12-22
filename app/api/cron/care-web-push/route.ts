import { NextRequest, NextResponse } from "next/server";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { dispatchClientNotification } from "@/lib/integrations/notifications/dispatcher";
import { renderWebPushTemplate } from "@/lib/domain/web-push/templates";

export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return process.env.NODE_ENV !== "production";
  return (
    req.headers.get("authorization") === `Bearer ${secret}` ||
    req.nextUrl.searchParams.get("secret") === secret
  );
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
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

    for (const tpl of templates) {
      const targetTime = new Date(
        now.getTime() +
          (tpl.triggerType === "BEFORE_VISIT"
            ? tpl.offsetHours * 3600_000
            : -tpl.offsetHours * 3600_000)
      );
      const from = new Date(targetTime.getTime() - 15 * 60_000);
      const to = new Date(targetTime.getTime() + 15 * 60_000);

      const appts = await prisma.appointment.findMany({
        where: {
          clinicId: tpl.clinicId,
          ...(tpl.serviceId ? { serviceId: tpl.serviceId } : {}),
          ...(tpl.subServiceId ? { subServiceId: tpl.subServiceId } : {}),
          status:
            tpl.triggerType === "BEFORE_VISIT"
              ? { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] }
              : { in: [AppointmentStatus.COMPLETED, AppointmentStatus.IN_PROGRESS] },
          date: { gte: from, lte: to },
        },
        include: {
          client: { select: { id: true, userId: true, fullName: true } },
          service: { select: { title: true } },
          subService: { select: { title: true } },
        },
        take: 100,
      });

      for (const appt of appts) {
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

        const dedupeKey = `care:${tpl.id}:${appt.id}:${tpl.triggerType}`;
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
    }

    return NextResponse.json({ success: true, sent, skippedDuplicate });
  } catch (err) {
    console.error("Cron care-web-push error:", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
