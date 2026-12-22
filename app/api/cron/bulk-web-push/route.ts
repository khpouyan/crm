import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/core/prisma";
import { dispatchBulkClientNotifications } from "@/lib/integrations/notifications/dispatcher";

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
    const dueCampaigns = await prisma.bulkWebPushCampaign.findMany({
      where: {
        status: "SCHEDULED",
        scheduledFor: { lte: now },
      },
      take: 50,
    });

    let processed = 0;

    for (const c of dueCampaigns) {
      const rawFilters =
        c.targetFilters &&
        typeof c.targetFilters === "object" &&
        !Array.isArray(c.targetFilters)
          ? (c.targetFilters as Record<string, unknown>)
          : {};

      const mode = rawFilters.mode;
      const serviceId =
        typeof rawFilters.serviceId === "string" ? rawFilters.serviceId : null;
      const subServiceId =
        typeof rawFilters.subServiceId === "string"
          ? rawFilters.subServiceId
          : null;
      const clientIds = Array.isArray(rawFilters.clientIds)
        ? rawFilters.clientIds.filter((x): x is string => typeof x === "string")
        : [];

      const clients =
        mode === "SELECTED_CLIENTS"
          ? await prisma.client.findMany({
              where: { clinicId: c.clinicId, id: { in: clientIds } },
              select: { id: true, userId: true },
              take: 500,
            })
          : mode === "SERVICE" && serviceId
          ? await prisma.client.findMany({
              where: {
                clinicId: c.clinicId,
                OR: [
                  {
                    appointments: {
                      some: {
                        clinicId: c.clinicId,
                        serviceId,
                        ...(subServiceId ? { subServiceId } : {}),
                      },
                    },
                  },
                  {
                    providedServices: {
                      some: {
                        ...(subServiceId
                          ? { subServiceId }
                          : { subService: { serviceId } }),
                      },
                    },
                  },
                ],
              },
              select: { id: true, userId: true },
              take: 500,
            })
          : await prisma.client.findMany({
              where: { clinicId: c.clinicId },
              select: { id: true, userId: true },
              take: 500,
            });

      if (clients.length > 0) {
        await dispatchBulkClientNotifications({
          clinicId: c.clinicId,
          recipients: clients.map((cl) => ({ userId: cl.userId, clientId: cl.id })),
          type: "GENERAL",
          eventKey: "discountAndOffers",
          title: c.title,
          body: c.messageBody,
          url: c.targetUrl || "/dashboard/inbox",
        });
      }

      await prisma.bulkWebPushCampaign.update({
        where: { id: c.id },
        data: { status: "SENT", sentCount: clients.length },
      });
      processed += 1;
    }

    return NextResponse.json({ success: true, processed });
  } catch (err) {
    console.error("Cron bulk-web-push error:", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
