import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { parseAppointmentReminderSettings } from "@/lib/domain/client-portal/web-push-config";
import { ClinicDetailClient } from "@/components/client-portal/clinics/clinic-detail-client";

export const dynamic = "force-dynamic";

export default async function ClientClinicDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ clinicId: string }>;
  searchParams: Promise<{ tab?: string; openCancel?: string }>;
}) {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const { clinicId } = await params;
  const { tab, openCancel } = await searchParams;

  const [client, bookableServices, bookableTherapists] = await Promise.all([
    prisma.client.findUnique({
      where: {
        userId_clinicId: {
          userId: user.id,
          clinicId,
        },
      },
      select: {
        id: true,
        walletBalance: true,
        clinic: {
          select: {
            id: true,
            name: true,
            province: true,
            city: true,
            address: true,
            landlinePhone: true,
            clientPortalConfig: true,
          },
        },
        providedServices: {
          orderBy: { performedAt: "desc" },
          select: {
            id: true,
            performedAt: true,
            finalPrice: true,
            description: true,
            therapistNameSnapshot: true,
            subService: {
              select: {
                title: true,
                service: { select: { title: true } },
              },
            },
            therapist: {
              select: {
                jobTitle: true,
                user: { select: { fullName: true } },
              },
            },
          },
        },
        walletTransactions: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            type: true,
            source: true,
            amount: true,
            description: true,
            createdAt: true,
          },
        },
        attachments: {
          where: { isVisibleToClient: true },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            fileUrl: true,
            fileType: true,
            createdAt: true,
          },
        },
        appointments: {
          orderBy: [{ date: "desc" }, { startTime: "desc" }],
          take: 50,
          select: {
            id: true,
            serviceId: true,
            subServiceId: true,
            therapistId: true,
            date: true,
            startTime: true,
            endTime: true,
            status: true,
            clientConfirmedAt: true,
            clientCancelRequestedAt: true,
            clientCancelReason: true,
            service: { select: { title: true } },
            subService: { select: { title: true } },
            therapist: {
              select: {
                jobTitle: true,
                user: { select: { fullName: true } },
              },
            },
            rescheduleRequests: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: {
                requestedDate: true,
                requestedStartTime: true,
                status: true,
                clinicResponse: true,
              },
            },
          },
        },
        callCenterLogs: {
          orderBy: { calledAt: "desc" },
          take: 50,
          select: {
            id: true,
            direction: true,
            phoneNumber: true,
            durationSeconds: true,
            status: true,
            summary: true,
            recordingUrl: true,
            calledAt: true,
          },
        },
      },
    }),
    prisma.service.findMany({
      where: { clinicId },
      orderBy: { title: "asc" },
      select: {
        id: true,
        title: true,
        subServices: {
          orderBy: { title: "asc" },
          select: { id: true, title: true, price: true },
        },
      },
    }),
    prisma.clinicUser.findMany({
      where: {
        clinicId,
        deletedAt: null,
        isActive: true,
        canBeTherapist: true,
      },
      select: {
        id: true,
        jobTitle: true,
        user: { select: { fullName: true } },
      },
    }),
  ]);

  if (!client) {
    notFound();
  }

  const portalCfg =
    client.clinic.clientPortalConfig &&
    typeof client.clinic.clientPortalConfig === "object" &&
    !Array.isArray(client.clinic.clientPortalConfig)
      ? (client.clinic.clientPortalConfig as Record<string, unknown>)
      : {};

  const reminderCfg = parseAppointmentReminderSettings(
    client.clinic.clientPortalConfig
  );

  const allowAttachmentsView = Boolean(portalCfg.allowAttachmentsView);
  const allowRescheduleRequest =
    portalCfg.allowRescheduleRequest === undefined
      ? true
      : Boolean(portalCfg.allowRescheduleRequest);
  const showOffersAndDiscounts =
    portalCfg.showOffersAndDiscounts === undefined
      ? true
      : Boolean(portalCfg.showOffersAndDiscounts);
  const showCallCenterTab =
    Boolean(portalCfg.callCenterEnabled) || client.callCenterLogs.length > 0;

  const now = new Date();
  const [rawDiscounts, rawCashbacks] = showOffersAndDiscounts
    ? await Promise.all([
        prisma.discountCode.findMany({
          where: {
            clinicId,
            isActive: true,
            validFrom: { lte: now },
            validTo: { gte: now },
            OR: [
              { clients: { none: {} } },
              { clients: { some: { id: client.id } } },
            ],
          },
          orderBy: { validTo: "asc" },
          select: {
            id: true,
            code: true,
            title: true,
            description: true,
            type: true,
            value: true,
            maxDiscountAmount: true,
            minInvoiceAmount: true,
            maxUsageCount: true,
            maxUsagePerClient: true,
            usedCount: true,
            validTo: true,
            services: { select: { title: true } },
            subServices: { select: { title: true } },
            _count: {
              select: {
                clients: true,
              },
            },
            redemptions: {
              where: { clientId: client.id },
              select: { id: true },
            },
          },
        }),
        prisma.cashbackRule.findMany({
          where: {
            clinicId,
            isActive: true,
            validFrom: { lte: now },
            validTo: { gte: now },
          },
          orderBy: { validTo: "asc" },
          select: {
            id: true,
            title: true,
            description: true,
            type: true,
            value: true,
            maxCashbackAmount: true,
            validTo: true,
            services: { select: { title: true } },
            subServices: { select: { title: true } },
          },
        }),
      ])
    : [[], []];

  const offerDiscounts = rawDiscounts
    .filter((d) => {
      if (d.maxUsageCount !== null && d.usedCount >= d.maxUsageCount) {
        return false;
      }
      if (
        d.maxUsagePerClient !== null &&
        d.redemptions.length >= d.maxUsagePerClient
      ) {
        return false;
      }
      return true;
    })
    .map((d) => ({
      id: d.id,
      code: d.code,
      title: d.title,
      description: d.description,
      type: d.type,
      value: d.value,
      maxDiscountAmount: d.maxDiscountAmount,
      minInvoiceAmount: d.minInvoiceAmount,
      validToIso: d.validTo.toISOString(),
      isExclusive: d._count.clients > 0,
      remainingClientUses:
        d.maxUsagePerClient !== null
          ? Math.max(0, d.maxUsagePerClient - d.redemptions.length)
          : null,
      serviceTitles: Array.from(
        new Set([
          ...d.services.map((s) => s.title),
          ...d.subServices.map((ss) => ss.title),
        ])
      ),
    }));

  const offerCashbacks = rawCashbacks.map((cb) => ({
    id: cb.id,
    title: cb.title,
    description: cb.description,
    type: cb.type,
    value: cb.value,
    maxCashbackAmount: cb.maxCashbackAmount,
    validToIso: cb.validTo.toISOString(),
    serviceTitles: Array.from(
      new Set([
        ...cb.services.map((s) => s.title),
        ...cb.subServices.map((ss) => ss.title),
      ])
    ),
  }));

  return (
    <ClinicDetailClient
      clinic={{
        id: client.clinic.id,
        name: client.clinic.name,
        province: client.clinic.province,
        city: client.clinic.city,
        address: client.clinic.address,
        landlinePhone: client.clinic.landlinePhone,
      }}
      walletBalance={client.walletBalance}
      allowAttachmentsView={allowAttachmentsView}
      allowRescheduleRequest={allowRescheduleRequest}
      allowClientConfirm={reminderCfg.allowClientConfirm}
      allowClientCancelRequest={reminderCfg.allowClientCancelRequest}
      showOffersAndDiscounts={showOffersAndDiscounts}
      showCallCenterTab={showCallCenterTab}
      initialTab={openCancel ? "appointments" : tab ?? "services"}
      services={client.providedServices.map((s) => ({
        id: s.id,
        serviceTitle: s.subService.service.title,
        subServiceTitle: s.subService.title,
        therapistName:
          s.therapist?.user.fullName ||
          s.therapistNameSnapshot ||
          s.therapist?.jobTitle ||
          null,
        performedAtIso: s.performedAt.toISOString(),
        finalPrice: s.finalPrice,
        description: s.description,
      }))}
      walletTransactions={client.walletTransactions.map((tx) => ({
        id: tx.id,
        type: tx.type,
        source: tx.source,
        amount: tx.amount,
        description: tx.description,
        createdAtIso: tx.createdAt.toISOString(),
      }))}
      attachments={
        allowAttachmentsView
          ? client.attachments.map((a) => ({
              id: a.id,
              title: a.title,
              fileUrl: a.fileUrl,
              fileType: a.fileType,
              createdAtIso: a.createdAt.toISOString(),
            }))
          : []
      }
      appointments={client.appointments.map((a) => {
        const latestReq = a.rescheduleRequests[0] ?? null;
        return {
          id: a.id,
          serviceId: a.serviceId,
          subServiceId: a.subServiceId,
          therapistId: a.therapistId,
          serviceTitle: a.service.title,
          subServiceTitle: a.subService?.title ?? null,
          therapistName:
            a.therapist?.user.fullName || a.therapist?.jobTitle || null,
          dateIso: a.date.toISOString(),
          startTime: a.startTime,
          endTime: a.endTime,
          status: a.status,
          clientConfirmedAtIso: a.clientConfirmedAt
            ? a.clientConfirmedAt.toISOString()
            : null,
          clientCancelRequestedAtIso: a.clientCancelRequestedAt
            ? a.clientCancelRequestedAt.toISOString()
            : null,
          clientCancelReason: a.clientCancelReason,
          latestReschedule: latestReq
            ? {
                requestedDateIso: latestReq.requestedDate.toISOString(),
                requestedStartTime: latestReq.requestedStartTime,
                status: latestReq.status,
                clinicResponse: latestReq.clinicResponse,
              }
            : null,
        };
      })}
      bookableServices={bookableServices}
      bookableTherapists={bookableTherapists.map((t) => ({
        id: t.id,
        name: t.user.fullName || t.jobTitle,
      }))}
      callCenterLogs={client.callCenterLogs.map((c) => ({
        id: c.id,
        direction: c.direction,
        phoneNumber: c.phoneNumber,
        durationSeconds: c.durationSeconds,
        status: c.status,
        summary: c.summary,
        recordingUrl: c.recordingUrl,
        calledAtIso: c.calledAt.toISOString(),
      }))}
      offerDiscounts={offerDiscounts}
      offerCashbacks={offerCashbacks}
    />
  );
}
