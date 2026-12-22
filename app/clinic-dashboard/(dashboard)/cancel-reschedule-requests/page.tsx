import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { CancelRescheduleRequestsClient } from "@/components/clinic-dashboard/appointments/cancel-reschedule-requests-client";

export const dynamic = "force-dynamic";

export default async function CancelRescheduleRequestsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [cancelRows, logRows] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        clinicId: ctx.clinicId,
        clientCancelRequestedAt: { not: null },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      orderBy: { clientCancelRequestedAt: "desc" },
      select: {
        id: true,
        date: true,
        startTime: true,
        status: true,
        clientCancelReason: true,
        clientCancelRequestedAt: true,
        service: { select: { title: true } },
        client: {
          select: { fullName: true, user: { select: { fullName: true, phone: true } } },
        },
      },
    }),
    prisma.clientNotification.findMany({
      where: {
        clinicId: ctx.clinicId,
        type: "RESCHEDULE_LOG",
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <CancelRescheduleRequestsClient
      cancelRequests={cancelRows.map((r) => ({
        id: r.id,
        clientName: r.client.fullName || r.client.user.fullName || "مراجع",
        phone: r.client.user.phone.startsWith("NO_PHONE_")
          ? ""
          : r.client.user.phone,
        serviceTitle: r.service.title,
        dateIso: r.date.toISOString(),
        startTime: r.startTime,
        status: r.status,
        reason: r.clientCancelReason,
        requestedAtIso: (r.clientCancelRequestedAt || new Date()).toISOString(),
      }))}
      rescheduleLogs={logRows.map((l) => {
        const meta =
          l.metadata && typeof l.metadata === "object" && !Array.isArray(l.metadata)
            ? (l.metadata as Record<string, unknown>)
            : {};
        return {
          id: l.id,
          title: l.title,
          body: l.body,
          oldDate: String(meta.oldDate || ""),
          oldStartTime: String(meta.oldStartTime || ""),
          newDate: String(meta.newDate || ""),
          newStartTime: String(meta.newStartTime || ""),
          reason: typeof meta.reason === "string" ? meta.reason : null,
          createdAtIso: l.createdAt.toISOString(),
        };
      })}
    />
  );
}
