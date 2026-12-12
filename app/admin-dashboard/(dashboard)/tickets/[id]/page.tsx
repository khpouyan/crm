import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";
import { AdminTicketDetailClient } from "@/components/admin-dashboard/tickets/admin-ticket-detail-client";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminTicketDetailPage({ params }: PageProps) {
  const admin = await getCurrentSuperAdmin();
  if (!admin) {
    redirect("/admin-dashboard/login");
  }

  const { id } = await params;

  const ticket = await prisma.supportTicket.findUnique({
    where: { id },
    include: {
      clinic: {
        select: {
          id: true,
          name: true,
          subdomain: true,
          smsBalance: true,
          planExpiresAt: true,
          activePlan: { select: { name: true } },
        },
      },
      creator: {
        select: {
          jobTitle: true,
          user: { select: { fullName: true, phone: true } },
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
    creatorJobTitle: ticket.creator?.jobTitle || null,
    creatorPhone: ticket.creator?.user.phone || null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    clinic: {
      id: ticket.clinic.id,
      name: ticket.clinic.name,
      subdomain: ticket.clinic.subdomain,
      smsBalance: ticket.clinic.smsBalance,
      planName: ticket.clinic.activePlan?.name || "بدون پلن",
      planExpiresAt: ticket.clinic.planExpiresAt
        ? ticket.clinic.planExpiresAt.toISOString()
        : null,
    },
    messages: ticket.messages.map((m) => ({
      id: m.id,
      body: m.body,
      isFromAdmin: m.isFromAdmin,
      senderName: m.isFromAdmin
        ? m.sender?.fullName || "پشتیبانی کلینیتو"
        : m.sender?.fullName || ticket.creatorNameSnapshot || "کاربر کلینیک",
      createdAt: m.createdAt.toISOString(),
    })),
  };

  return <AdminTicketDetailClient ticket={serialized} />;
}
