import { redirect } from "next/navigation";
import { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { ClinicTicketsClient } from "@/components/clinic-dashboard/tickets/clinic-tickets-client";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
  }>;
}

export default async function ClinicTicketsPage({ searchParams }: PageProps) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  if (!ctx.clinicUser.isOwner && !hasPermission(ctx.clinicUser, "other.messages")) {
    redirect("/clinic-dashboard");
  }

  const resolvedParams = await searchParams;
  const q = (resolvedParams.q || "").trim();
  const statusFilter = resolvedParams.status || "ALL";

  const validStatuses: TicketStatus[] = ["OPEN", "PENDING_ADMIN", "ANSWERED", "CLOSED"];
  const typedStatus = validStatuses.includes(statusFilter as TicketStatus)
    ? (statusFilter as TicketStatus)
    : undefined;

  const [tickets, allStatuses] = await Promise.all([
    prisma.supportTicket.findMany({
      where: {
        clinicId: ctx.clinicId,
        ...(typedStatus ? { status: typedStatus } : {}),
        ...(q
          ? {
              OR: [
                { subject: { contains: q, mode: "insensitive" } },
                { id: { contains: q, mode: "insensitive" } },
                { creatorNameSnapshot: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      include: {
        creator: {
          select: {
            jobTitle: true,
            user: { select: { fullName: true } },
          },
        },
        _count: {
          select: { messages: true },
        },
      },
    }),
    prisma.supportTicket.groupBy({
      by: ["status"],
      where: { clinicId: ctx.clinicId },
      _count: { _all: true },
    }),
  ]);

  const counts = {
    total: 0,
    open: 0,
    answered: 0,
    closed: 0,
  };

  for (const row of allStatuses) {
    counts.total += row._count._all;
    if (row.status === "OPEN" || row.status === "PENDING_ADMIN") {
      counts.open += row._count._all;
    } else if (row.status === "ANSWERED") {
      counts.answered += row._count._all;
    } else if (row.status === "CLOSED") {
      counts.closed += row._count._all;
    }
  }

  const serializedTickets = tickets.map((t) => ({
    id: t.id,
    subject: t.subject,
    department: t.department,
    priority: t.priority,
    status: t.status,
    creatorName:
      t.creator?.user.fullName || t.creatorNameSnapshot || "کاربر کلینیک",
    creatorJobTitle: t.creator?.jobTitle || null,
    messagesCount: t._count.messages,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-6 p-4 md:p-0">
      <ClinicTicketsClient
        tickets={serializedTickets}
        counts={counts}
        initialSearch={q}
        initialStatus={statusFilter}
      />
    </div>
  );
}
