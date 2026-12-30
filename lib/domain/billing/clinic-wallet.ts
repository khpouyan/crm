// lib/domain/billing/clinic-wallet.ts
import {
  ClinicWalletCategory,
  ClinicWalletTxType,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/core/prisma";

export function roundToman(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  const normalized = Math.round(value * 1_000_000) / 1_000_000;
  const ceiled = Math.ceil(normalized);
  return ceiled === 0 ? 0 : ceiled;
}
export async function getClinicWalletBalance(
  clinicId: string
): Promise<number> {
  const clinic = await prisma.clinic.findUnique({
    where: { id: clinicId },
    select: { walletBalance: true },
  });
  return roundToman(clinic?.walletBalance ?? 0);
}

interface WalletMutationInput {
  clinicId: string;
  amount: number; // همیشه عدد مثبت به تومان
  category: ClinicWalletCategory;
  title: string;
  description?: string;
  referenceId?: string;
  createdByUserId?: string;
}

/**
 * شارژ کیف پول واحد کلینیک (توسط سوپرادمین یا پس از پرداخت درگاه)
 */
export async function chargeClinicWallet(input: WalletMutationInput) {
  const cleanAmount = roundToman(Math.abs(input.amount));
  if (cleanAmount <= 0) {
    throw new Error("مبلغ شارژ باید بزرگ‌تر از صفر باشد.");
  }

  return prisma.$transaction(async (tx) => {
    const updatedClinic = await tx.clinic.update({
      where: { id: input.clinicId },
      data: {
        walletBalance: { increment: cleanAmount },
      },
      select: { walletBalance: true },
    });

    const nextBalance = roundToman(updatedClinic.walletBalance);
    const txRow = await tx.clinicWalletTransaction.create({
      data: {
        clinicId: input.clinicId,
        type: ClinicWalletTxType.CHARGE,
        category: input.category,
        amount: cleanAmount,
        balanceAfter: nextBalance,
        title: input.title,
        description: input.description || null,
        referenceId: input.referenceId || null,
        createdByUserId: input.createdByUserId || null,
      },
    });

    return { balanceAfter: nextBalance, transaction: txRow };
  });
}

/**
 * کسر اتمیک از کیف پول واحد کلینیک (هوش مصنوعی، پیامک، فضا و...)
 */
export async function deductClinicWallet(
  input: WalletMutationInput & {
    allowNegative?: boolean;
    txClient?: Prisma.TransactionClient;
  }
) {
  const cleanAmount = roundToman(Math.abs(input.amount));
  if (cleanAmount <= 0) {
    const current = await getClinicWalletBalance(input.clinicId);
    return { balanceAfter: current, transaction: null };
  }

  const run = async (tx: Prisma.TransactionClient) => {
    const currentClinic = await tx.clinic.findUnique({
      where: { id: input.clinicId },
      select: { walletBalance: true },
    });
    if (!currentClinic) {
      throw new Error("کلینیک یافت نشد.");
    }

    if (!input.allowNegative && currentClinic.walletBalance < cleanAmount) {
      throw new Error("موجودی کیف پول کلینیک کافی نیست.");
    }

    const updatedClinic = await tx.clinic.update({
      where: { id: input.clinicId },
      data: {
        walletBalance: { decrement: cleanAmount },
      },
      select: { walletBalance: true },
    });

    const nextBalance = roundToman(updatedClinic.walletBalance);
    const txRow = await tx.clinicWalletTransaction.create({
      data: {
        clinicId: input.clinicId,
        type: ClinicWalletTxType.DEDUCT,
        category: input.category,
        amount: cleanAmount,
        balanceAfter: nextBalance,
        title: input.title,
        description: input.description || null,
        referenceId: input.referenceId || null,
        createdByUserId: input.createdByUserId || null,
      },
    });

    return { balanceAfter: nextBalance, transaction: txRow };
  };

  if (input.txClient) {
    return run(input.txClient);
  }
  return prisma.$transaction(run);
}

/**
 * اصلاح دستی مثبت یا منفی موجودی کیف پول واحد توسط سوپرادمین
 */
export async function adjustClinicWallet(input: {
  clinicId: string;
  deltaAmount: number; // مثبت = افزایش، منفی = کاهش
  category?: ClinicWalletCategory;
  title: string;
  description?: string;
  createdByUserId?: string;
}) {
  const absDelta = roundToman(Math.abs(input.deltaAmount));
  const delta = input.deltaAmount < 0 ? -absDelta : absDelta;

  return prisma.$transaction(async (tx) => {
    const updatedClinic = await tx.clinic.update({
      where: { id: input.clinicId },
      data: {
        walletBalance:
          delta > 0 ? { increment: delta } : { decrement: Math.abs(delta) },
      },
      select: { walletBalance: true },
    });

    const nextBalance = roundToman(updatedClinic.walletBalance);
    const txRow = await tx.clinicWalletTransaction.create({
      data: {
        clinicId: input.clinicId,
        type:
          delta > 0
            ? ClinicWalletTxType.CHARGE
            : ClinicWalletTxType.ADJUSTMENT,
        category: input.category ?? ClinicWalletCategory.OTHER,
        amount: Math.abs(delta),
        balanceAfter: nextBalance,
        title: input.title,
        description: input.description || null,
        createdByUserId: input.createdByUserId || null,
      },
    });

    return { balanceAfter: nextBalance, transaction: txRow };
  });
}
