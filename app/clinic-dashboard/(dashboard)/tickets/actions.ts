"use server";

import { revalidatePath } from "next/cache";
import { TicketPriority } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";

function assertClinicTicketAccess(ctx: Awaited<ReturnType<typeof getCurrentClinicContext>>) {
  if (!ctx) {
    throw new Error("دسترسی غیرمجاز. لطفاً مجدداً وارد شوید.");
  }
  if (!ctx.clinicUser.isOwner && !hasPermission(ctx.clinicUser, "other.messages")) {
    throw new Error("شما مجوز دسترسی به بخش پشتیبانی و تیکت را ندارید.");
  }
  return ctx;
}

export async function createClinicTicketAction(input: {
  subject: string;
  department: string;
  priority: TicketPriority;
  body: string;
}) {
  try {
    const ctx = assertClinicTicketAccess(await getCurrentClinicContext());

    const subject = input.subject.trim();
    const department = input.department.trim() || "TECHNICAL";
    const body = input.body.trim();

    if (subject.length < 3) {
      return { success: false, error: "عنوان تیکت باید حداقل ۳ کاراکتر باشد." };
    }
    if (body.length < 5) {
      return { success: false, error: "متن پیام تیکت باید حداقل ۵ کاراکتر باشد." };
    }

    const validPriorities: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
    const priority: TicketPriority = validPriorities.includes(input.priority)
      ? input.priority
      : "MEDIUM";

    const creatorName =
      ctx.fullName?.trim() ||
      (ctx.clinicUser.isOwner ? "مدیر کلینیک" : ctx.clinicUser.jobTitle || "کاربر کلینیک");

    const ticket = await prisma.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({
        data: {
          clinicId: ctx.clinicId,
          creatorClinicUserId: ctx.clinicUserId,
          creatorNameSnapshot: creatorName,
          subject,
          department,
          priority,
          status: "OPEN",
        },
      });

      await tx.ticketMessage.create({
        data: {
          ticketId: created.id,
          senderUserId: ctx.userId,
          isFromAdmin: false,
          body,
        },
      });

      return created;
    });

    revalidatePath("/clinic-dashboard/tickets");
    revalidatePath("/admin-dashboard/tickets");

    return { success: true, ticketId: ticket.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ثبت تیکت پشتیبانی",
    };
  }
}

export async function replyClinicTicketAction(input: {
  ticketId: string;
  body: string;
}) {
  try {
    const ctx = assertClinicTicketAccess(await getCurrentClinicContext());

    const body = input.body.trim();
    if (!body) {
      return { success: false, error: "متن پاسخ نمی‌تواند خالی باشد." };
    }

    const ticket = await prisma.supportTicket.findFirst({
      where: {
        id: input.ticketId,
        clinicId: ctx.clinicId,
      },
      select: { id: true, status: true },
    });

    if (!ticket) {
      return { success: false, error: "تیکت مورد نظر یافت نشد." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderUserId: ctx.userId,
          isFromAdmin: false,
          body,
        },
      });

      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: {
          status: "PENDING_ADMIN",
        },
      });
    });

    revalidatePath("/clinic-dashboard/tickets");
    revalidatePath(`/clinic-dashboard/tickets/${ticket.id}`);
    revalidatePath("/admin-dashboard/tickets");
    revalidatePath(`/admin-dashboard/tickets/${ticket.id}`);

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ارسال پیام",
    };
  }
}

export async function closeClinicTicketAction(ticketId: string) {
  try {
    const ctx = assertClinicTicketAccess(await getCurrentClinicContext());

    const ticket = await prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        clinicId: ctx.clinicId,
      },
      select: { id: true },
    });

    if (!ticket) {
      return { success: false, error: "تیکت یافت نشد." };
    }

    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "CLOSED" },
    });

    revalidatePath("/clinic-dashboard/tickets");
    revalidatePath(`/clinic-dashboard/tickets/${ticket.id}`);
    revalidatePath("/admin-dashboard/tickets");
    revalidatePath(`/admin-dashboard/tickets/${ticket.id}`);

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در بستن تیکت",
    };
  }
}
