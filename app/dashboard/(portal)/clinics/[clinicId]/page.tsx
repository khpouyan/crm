import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { ClinicDetailClient } from "@/components/client-portal/clinics/clinic-detail-client";

export const dynamic = "force-dynamic";

export default async function ClientClinicDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ clinicId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const { clinicId } = await params;
  const { tab } = await searchParams;

  const client = await prisma.client.findUnique({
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
    },
  });

  if (!client) {
    notFound();
  }

  const portalCfg =
    client.clinic.clientPortalConfig &&
    typeof client.clinic.clientPortalConfig === "object" &&
    !Array.isArray(client.clinic.clientPortalConfig)
      ? (client.clinic.clientPortalConfig as Record<string, unknown>)
      : {};

  const allowAttachmentsView = Boolean(portalCfg.allowAttachmentsView);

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
      initialTab={tab ?? "services"}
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
    />
  );
}
