import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { ClinicBulkWebPushClient } from "@/components/clinic-dashboard/web-push/bulk-messages-client";

export const dynamic = "force-dynamic";

export default async function ClinicBulkWebPushPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [rows, approvedTemplates] = await Promise.all([
    prisma.bulkWebPushCampaign.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.webPushTemplate.findMany({
      where: {
        categoryKey: "BULK_MESSAGE",
        approvalStatus: "Approved",
        isActive: true,
        OR: [{ clinicId: null }, { clinicId: ctx.clinicId }],
      },
      select: { id: true, title: true, body: true },
    }),
  ]);

  return (
    <ClinicBulkWebPushClient
      approvedTemplates={approvedTemplates}
      campaigns={rows.map((r) => ({
        id: r.id,
        title: r.title,
        messageBody: r.messageBody,
        targetUrl: r.targetUrl,
        scheduledFor: r.scheduledFor ? r.scheduledFor.toISOString() : null,
        status: r.status,
        sentCount: r.sentCount,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
