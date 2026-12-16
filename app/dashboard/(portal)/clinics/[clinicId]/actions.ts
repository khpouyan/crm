"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { toPersianDigits } from "@/lib/localization/persian-date";

const MIN_TOPUP_TOMAN = 10_000;
const MAX_TOPUP_TOMAN = 100_000_000;

export async function sandboxTopupClinicWalletAction(params: {
  clinicId: string;
  amount: number;
  outcome: "SUCCESS" | "FAILED";
}): Promise<{
  success: boolean;
  error?: string;
  newBalance?: number;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const amount = Math.floor(Number(params.amount));
    if (!Number.isFinite(amount) || amount < MIN_TOPUP_TOMAN) {
      return {
        success: false,
        error: `حداقل مبلغ شارژ کیف پول ${toPersianDigits(
          MIN_TOPUP_TOMAN.toLocaleString("en-US")
        )} تومان است.`,
      };
    }

    if (amount > MAX_TOPUP_TOMAN) {
      return {
        success: false,
        error: `حداکثر مبلغ شارژ در هر تراکنش ${toPersianDigits(
          MAX_TOPUP_TOMAN.toLocaleString("en-US")
        )} تومان است.`,
      };
    }

    const client = await prisma.client.findUnique({
      where: {
        userId_clinicId: {
          userId: user.id,
          clinicId: params.clinicId,
        },
      },
      select: {
        id: true,
        clinicId: true,
        walletBalance: true,
        clinic: { select: { name: true } },
      },
    });

    if (!client) {
      return { success: false, error: "پرونده شما در این کلینیک یافت نشد." };
    }

    if (params.outcome === "FAILED") {
      return {
        success: false,
        error: "پرداخت در درگاه آزمایشی (Sandbox) ناموفق بود. مبلغی به کیف پول اضافه نشد.",
      };
    }

    const updatedClient = await prisma.$transaction(async (tx) => {
      const updated = await tx.client.update({
        where: { id: client.id },
        data: {
          walletBalance: { increment: amount },
        },
        select: { walletBalance: true },
      });

      await tx.walletTransaction.create({
        data: {
          clientId: client.id,
          type: "CREDIT",
          source: "PORTAL_TOPUP",
          amount,
          paymentMethod: "ONLINE_SANDBOX",
          description: "شارژ آنلاین کیف پول از پرتال مراجعین (درگاه آزمایشی)",
        },
      });

      await tx.clientNotification.create({
        data: {
          clinicId: client.clinicId,
          clientId: client.id,
          userId: user.id,
          type: "WALLET",
          title: "کیف پول شما شارژ شد",
          body: `مبلغ ${toPersianDigits(
            amount.toLocaleString("en-US")
          )} تومان به کیف پول شما در «${client.clinic.name}» اضافه شد.`,
        },
      });

      return updated;
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/clinics");
    revalidatePath(`/dashboard/clinics/${params.clinicId}`);

    return {
      success: true,
      newBalance: updatedClient.walletBalance,
    };
  } catch (err) {
    console.error("sandboxTopupClinicWalletAction error:", err);
    return {
      success: false,
      error: "خطا در شارژ کیف پول. لطفاً دوباره تلاش کنید.",
    };
  }
}
