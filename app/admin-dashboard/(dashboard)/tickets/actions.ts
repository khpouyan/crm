"use server";

import { revalidatePath } from "next/cache";
import { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";

export async function replyAdminTicketAction(input: {
  ticketId: string;
  body: string;
  markClosed?: boolean;
}) {
  try {
    const admin = await getCurrentSuperAdmin();
    if (!admin) {
      return { success: false, error: "دسترسی سوپرادمین تایید نشد." };
    }

    const body = input.body.trim();
    if (!body) {
      return { success: false, error: "متن پاسخ نمی‌تواند خالی باشد." };
    }

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: input.ticketId },
      select: { id: true },
    });

    if (!ticket) {
      return { success: false, error: "تیکت یافت نشد." };
    }

    const nextStatus: TicketStatus = input.markClosed ? "CLOSED" : "ANSWERED";

    await prisma.$transaction(async (tx) => {
      await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderUserId: admin.userId,
          isFromAdmin: true,
          body,
        },
      });

      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: {
          status: nextStatus,
        },
      });
    });

    revalidatePath("/admin-dashboard/tickets");
    revalidatePath(`/admin-dashboard/tickets/${ticket.id}`);
    revalidatePath("/clinic-dashboard/tickets");
    revalidatePath(`/clinic-dashboard/tickets/${ticket.id}`);

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ثبت پاسخ پشتیبانی",
    };
  }
}

export async function updateAdminTicketStatusAction(input: {
  ticketId: string;
  status: TicketStatus;
}) {
  try {
    const admin = await getCurrentSuperAdmin();
    if (!admin) {
      return { success: false, error: "دسترسی سوپرادمین تایید نشد." };
    }

    const validStatuses: TicketStatus[] = [
      "OPEN",
      "PENDING_ADMIN",
      "ANSWERED",
      "CLOSED",
    ];
    if (!validStatuses.includes(input.status)) {
      return { success: false, error: "وضعیت انتخاب‌شده معتبر نیست." };
    }

    await prisma.supportTicket.update({
      where: { id: input.ticketId },
      data: { status: input.status },
    });

    revalidatePath("/admin-dashboard/tickets");
    revalidatePath(`/admin-dashboard/tickets/${input.ticketId}`);
    revalidatePath("/clinic-dashboard/tickets");
    revalidatePath(`/clinic-dashboard/tickets/${input.ticketId}`);

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت تیکت",
    };
  }
}
