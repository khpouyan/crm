// app/clinic-dashboard/(dashboard)/sms/bulk-messages/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import {
  BulkMessagesClient,
  type BulkCampaignRow,
} from "@/components/clinic-dashboard/sms/bulk-messages-client";

export const dynamic = "force-dynamic";

export default async function ClinicBulkMessagesPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const rows = await prisma.bulkSmsCampaign.findMany({
    where: { clinicId: ctx.clinicId },
    orderBy: { createdAt: "desc" },
  });

  const campaigns: BulkCampaignRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    messageBody: r.messageBody,
    scheduledFor: r.scheduledFor ? r.scheduledFor.toISOString() : null,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));

  return <BulkMessagesClient campaigns={campaigns} />;
}
