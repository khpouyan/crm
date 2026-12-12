import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { ClinicTicketThreadClient } from "@/components/clinic-dashboard/tickets/clinic-ticket-thread-client";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ClinicTicketDetailPage({ params }: PageProps) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  if (!ctx.clinicUser.isOwner && !hasPermission(ctx.clinicUser, "other.messages")) {
    redirect("/clinic-dashboard");
  }

  const { id } = await params;

  const ticket = await prisma.supportTicket.findFirst({
    where: {
      id,
      clinicId: ctx.clinicId,
    },
    include: {
      creator: {
        select: {
          jobTitle: true,
          user: { select: { fullName: true } },
        },
      },
      messages: {
        orderBy: { createdAt: "asc" },
        include: {
          sender: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      },
    },
  });

  if (!ticket) {
    notFound();
  }

  const serialized = {
    id: ticket.id,
    subject: ticket.subject,
    department: ticket.department,
    priority: ticket.priority,
    status: ticket.status,
    creatorName:
      ticket.creator?.user.fullName || ticket.creatorNameSnapshot || "کاربر کلینیک",
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    messages: ticket.messages.map((m) => ({
      id: m.id,
      body: m.body,
      isFromAdmin: m.isFromAdmin,
      senderName: m.isFromAdmin
        ? m.sender?.fullName || "پشتیبانی کلینیتو"
        : m.sender?.fullName || ticket.creatorNameSnapshot || "کاربر کلینیک",
      isCurrentUser: m.senderUserId === ctx.userId && !m.isFromAdmin,
      createdAt: m.createdAt.toISOString(),
    })),
  };

  return (
    <div className="space-y-6 p-4 md:p-0">
      <ClinicTicketThreadClient ticket={serialized} />
    </div>
  );
}
