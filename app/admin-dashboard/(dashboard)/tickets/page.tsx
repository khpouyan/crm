import { redirect } from "next/navigation";
import { TicketPriority, TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";
import { AdminTicketsClient } from "@/components/admin-dashboard/tickets/admin-tickets-client";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
    priority?: string;
  }>;
}

export default async function AdminTicketsPage({ searchParams }: PageProps) {
  const admin = await getCurrentSuperAdmin();
  if (!admin) {
    redirect("/admin-dashboard/login");
  }

  const resolved = await searchParams;
  const q = (resolved.q || "").trim();
  const statusFilter = resolved.status || "ALL";
  const priorityFilter = resolved.priority || "ALL";

  const validStatuses: TicketStatus[] = ["OPEN", "PENDING_ADMIN", "ANSWERED", "CLOSED"];
  const typedStatus = validStatuses.includes(statusFilter as TicketStatus)
    ? (statusFilter as TicketStatus)
    : undefined;

  const validPriorities: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
  const typedPriority = validPriorities.includes(priorityFilter as TicketPriority)
    ? (priorityFilter as TicketPriority)
    : undefined;

  const [tickets, statusGroups] = await Promise.all([
    prisma.supportTicket.findMany({
      where: {
        ...(typedStatus ? { status: typedStatus } : {}),
        ...(typedPriority ? { priority: typedPriority } : {}),
        ...(q
          ? {
              OR: [
                { subject: { contains: q, mode: "insensitive" } },
                { id: { contains: q, mode: "insensitive" } },
                { creatorNameSnapshot: { contains: q, mode: "insensitive" } },
                { clinic: { name: { contains: q, mode: "insensitive" } } },
                { clinic: { subdomain: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        clinic: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            activePlan: { select: { name: true } },
          },
        },
        creator: {
          select: {
            jobTitle: true,
            user: { select: { fullName: true, phone: true } },
          },
        },
        _count: {
          select: { messages: true },
        },
      },
    }),
    prisma.supportTicket.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counts = {
    total: 0,
    needsReply: 0,
    answered: 0,
    closed: 0,
  };

  for (const row of statusGroups) {
    counts.total += row._count._all;
    if (row.status === "OPEN" || row.status === "PENDING_ADMIN") {
      counts.needsReply += row._count._all;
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
    clinicId: t.clinic.id,
    clinicName: t.clinic.name,
    clinicSubdomain: t.clinic.subdomain,
    clinicPlanName: t.clinic.activePlan?.name || "بدون پلن",
    creatorName:
      t.creator?.user.fullName || t.creatorNameSnapshot || "کاربر کلینیک",
    creatorPhone: t.creator?.user.phone || null,
    messagesCount: t._count.messages,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <AdminTicketsClient
      tickets={serializedTickets}
      counts={counts}
      initialSearch={q}
      initialStatus={statusFilter}
      initialPriority={priorityFilter}
    />
  );
}
