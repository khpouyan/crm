import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { ClinicCareWebPushClient } from "@/components/clinic-dashboard/web-push/care-messages-client";

export const dynamic = "force-dynamic";

export default async function ClinicCareWebPushPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [rows, services] = await Promise.all([
    prisma.careWebPushTemplate.findMany({
      where: { clinicId: ctx.clinicId },
      include: {
        service: { select: { title: true } },
        subService: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        title: true,
        subServices: {
          select: { id: true, title: true },
          orderBy: { title: "asc" },
        },
      },
      orderBy: { title: "asc" },
    }),
  ]);

  return (
    <ClinicCareWebPushClient
      services={services}
      items={rows.map((r) => ({
        id: r.id,
        title: r.title,
        serviceId: r.serviceId,
        serviceTitle: r.service?.title ?? null,
        subServiceId: r.subServiceId,
        subServiceTitle: r.subService?.title ?? null,
        triggerType: r.triggerType,
        offsetHours: r.offsetHours,
        messageBody: r.messageBody,
        isActive: r.isActive,
      }))}
    />
  );
}
