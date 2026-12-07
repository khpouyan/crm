// app/clinic-dashboard/(dashboard)/clients/[id]/messages/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import {
  formatKavenegarDeliveryLabel,
  getKavenegarSmsStatusByMessageIds,
  getKavenegarSmsStatusByReceptor,
} from "@/lib/integrations/kavenegar/kavenegar-status";

export async function refreshClientSmsStatusesAction(clientId: string) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    if (!hasPermission(ctx.clinicUser, "patients.view")) {
      return { success: false, error: "شما مجوز مشاهده پیامک‌ها را ندارید." };
    }

    const client = await prisma.client.findFirst({
      where: { id: clientId, clinicId: ctx.clinicId },
      include: {
        user: { select: { phone: true } },
        smsLogs: {
          orderBy: { sentAt: "desc" },
          take: 100,
        },
      },
    });

    if (!client) {
      return { success: false, error: "پرونده مراجع یافت نشد." };
    }

    if (client.smsLogs.length === 0) {
      return { success: true, updatedCount: 0 };
    }

    let updatedCount = 0;

    // ۱. استعلام دقیق با شناسه messageid در صورت ثبت بودن
    const logsWithMessageId = client.smsLogs.filter(
      (log) => log.kavenegarMessageId && /^\d+$/.test(log.kavenegarMessageId)
    );

    if (logsWithMessageId.length > 0) {
      const idStatuses = await getKavenegarSmsStatusByMessageIds(
        logsWithMessageId.map((l) => l.kavenegarMessageId!)
      );
      const statusByMsgId = new Map(
        idStatuses.map((item) => [String(item.messageid), item])
      );

      for (const log of logsWithMessageId) {
        const remote = statusByMsgId.get(String(log.kavenegarMessageId));
        if (!remote) continue;

        // در کاوه‌نگار status=100 یعنی نامعتبر یا قدیمی‌تر از ۴۸ ساعت
        if (remote.status === 100 && log.status === "DELIVERED") {
          continue;
        }

        const formatted = formatKavenegarDeliveryLabel(remote.status);
        const nextStatus = formatted.isDelivered
          ? "DELIVERED"
          : formatted.isFailed
          ? "FAILED"
          : `KAVENEGAR_${remote.status}`;

        if (nextStatus !== log.status) {
          await prisma.smsLog.update({
            where: { id: log.id },
            data: { status: nextStatus },
          });
          updatedCount += 1;
        }
      }
    }

    // ۲. استعلام تکمیلی بر اساس شماره گیرنده برای پیامک‌های ۴۸ ساعت اخیر در صورت عدم وجود messageid
    const hasValidPhone =
      client.user.phone && !client.user.phone.startsWith("NO_PHONE_");
    const logsWithoutMessageId = client.smsLogs.filter(
      (log) =>
        !log.kavenegarMessageId &&
        Date.now() - new Date(log.sentAt).getTime() <= 48 * 60 * 60 * 1000
    );

    if (hasValidPhone && logsWithoutMessageId.length > 0) {
      const oldestMs = Math.min(
        ...logsWithoutMessageId.map((l) => new Date(l.sentAt).getTime())
      );
      const startUnix = Math.floor((oldestMs - 60_000) / 1000);
      const receptorEntries = await getKavenegarSmsStatusByReceptor({
        receptor: client.user.phone,
        startDateUnix: startUnix,
      });

      const deliveredRemote = receptorEntries.find((e) => e.status === 10);
      if (deliveredRemote) {
        for (const log of logsWithoutMessageId) {
          if (log.status !== "DELIVERED") {
            await prisma.smsLog.update({
              where: { id: log.id },
              data: {
                status: "DELIVERED",
                kavenegarMessageId:
                  log.kavenegarMessageId || String(deliveredRemote.messageid),
              },
            });
            updatedCount += 1;
          }
        }
      }
    }

    revalidatePath(`/clinic-dashboard/clients/${clientId}/messages`);
    return { success: true, updatedCount };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در استعلام وضعیت پیامک‌ها از کاوه‌نگار.",
    };
  }
}
