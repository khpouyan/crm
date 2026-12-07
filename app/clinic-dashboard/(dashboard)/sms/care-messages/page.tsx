// app/clinic-dashboard/(dashboard)/sms/care-messages/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import {
  CareMessagesClient,
  type CareMessageRow,
} from "@/components/clinic-dashboard/sms/care-messages-client";

export const dynamic = "force-dynamic";

export default async function ClinicCareMessagesPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [rows, services] = await Promise.all([
    prisma.careSmsTemplate.findMany({
      where: { clinicId: ctx.clinicId },
      include: { service: { select: { title: true } } },
      orderBy: { id: "desc" },
    }),
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
  ]);

  const careMessages: CareMessageRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    serviceId: r.serviceId,
    serviceTitle: r.service?.title || null,
    triggerType: r.triggerType,
    offsetHours: r.offsetHours,
    messageBody: r.messageBody,
    isActive: r.isActive,
  }));

  return <CareMessagesClient careMessages={careMessages} services={services} />;
}
