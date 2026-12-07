// app/clinic-dashboard/(dashboard)/sms/reports/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import {
  SmsReportsClient,
  type ClinicSmsReportRow,
} from "@/components/clinic-dashboard/sms/sms-reports-client";

export const dynamic = "force-dynamic";

export default async function ClinicSmsReportsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const rows = await prisma.smsLog.findMany({
    where: { clinicId: ctx.clinicId },
    include: {
      client: {
        include: { user: { select: { fullName: true } } },
      },
    },
    orderBy: { sentAt: "desc" },
    take: 500,
  });

  const logs: ClinicSmsReportRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title || "پیام سیستمی",
    messageBody: r.messageBody,
    partsCount: r.partsCount,
    mobileNumber: r.mobileNumber,
    clientName: r.client?.fullName || r.client?.user?.fullName || "—",
    status: r.status,
    sentAt: r.sentAt.toISOString(),
  }));

  return <SmsReportsClient logs={logs} />;
}
