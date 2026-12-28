"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import type { DraftPaymentItem } from "@/lib/ai/clinic-tools";

export async function confirmAiCreateClient(input: {
  fullName: string;
  phone: string;
  gender?: "MALE" | "FEMALE" | "NONE";
  notes?: string;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "دسترسی غیرمجاز" };
    if (!hasPermission(ctx.clinicUser, "patients.create")) {
      return { success: false, error: "مجوز ثبت پرونده جدید ندارید." };
    }

    const cleanName = input.fullName.trim();
    const cleanPhone = input.phone
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/\D/g, "");

    if (!cleanName || cleanPhone.length < 10) {
      return { success: false, error: "نام و شماره موبایل معتبر الزامی است." };
    }

    const result = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { phone: cleanPhone } });
      if (!user) {
        user = await tx.user.create({
          data: {
            phone: cleanPhone,
            fullName: cleanName,
            gender:
              input.gender && input.gender !== "NONE" ? input.gender : null,
          },
        });
      }

      const existingClient = await tx.client.findUnique({
        where: { userId_clinicId: { userId: user.id, clinicId: ctx.clinicId } },
      });

      if (existingClient) {
        return { alreadyExists: true, clientId: existingClient.id };
      }

      let nextFileNumber: number | null = null;
      if (ctx.clinic.fileNumberAutoEnabled) {
        const last = await tx.client.findFirst({
          where: { clinicId: ctx.clinicId, fileNumber: { not: null } },
          orderBy: { fileNumber: { sort: "desc", nulls: "last" } },
          select: { fileNumber: true },
        });
        nextFileNumber = Math.max(
          (last?.fileNumber ?? 0) + 1,
          ctx.clinic.fileNumberStartFrom
        );
      }

      const client = await tx.client.create({
        data: {
          userId: user.id,
          clinicId: ctx.clinicId,
          fullName: cleanName,
          fileNumber: nextFileNumber,
          gender: input.gender && input.gender !== "NONE" ? input.gender : null,
          notes: input.notes || null,
        },
      });

      return {
        alreadyExists: false,
        clientId: client.id,
        fileNumber: nextFileNumber,
      };
    });

    revalidatePath("/clinic-dashboard/clients");

    if (result.alreadyExists) {
      return {
        success: false,
        error: "پرونده‌ای با این شماره موبایل قبلا در این کلینیک ثبت شده است.",
      };
    }

    return {
      success: true,
      clientId: result.clientId,
      fileNumber: result.fileNumber,
    };
  } catch (error) {
    console.error("confirmAiCreateClient error:", error);
    return { success: false, error: "خطا در ثبت نهایی پرونده مراجع" };
  }
}

export async function confirmAiCreateService(input: {
  clientId: string;
  subServiceId: string;
  therapistId?: string;
  therapistName?: string;
  finalPrice: number;
  description?: string;
  payments?: DraftPaymentItem[];
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) return { success: false, error: "دسترسی غیرمجاز" };
    if (!hasPermission(ctx.clinicUser, "finance.accounting")) {
      return { success: false, error: "مجوز ثبت خدمت و فاکتور ندارید." };
    }

    const price = Math.max(0, Math.round(Number(input.finalPrice) || 0));
    const validPayments = (input.payments || [])
      .map((p) => ({
        ...p,
        amount: Math.max(0, Math.round(Number(p.amount) || 0)),
      }))
      .filter((p) => p.amount > 0);

    const paidAmount = validPayments.reduce((sum, p) => sum + p.amount, 0);
    const invoiceStatus =
      paidAmount >= price && price > 0
        ? "PAID"
        : paidAmount > 0
        ? "PARTIAL"
        : "UNPAID";

    const result = await prisma.$transaction(async (tx) => {
      const [client, subService] = await Promise.all([
        tx.client.findFirst({
          where: { id: input.clientId, clinicId: ctx.clinicId },
          select: { id: true, walletBalance: true },
        }),
        tx.subService.findFirst({
          where: {
            id: input.subServiceId,
            service: { clinicId: ctx.clinicId },
          },
          select: { id: true },
        }),
      ]);

      if (!client) throw new Error("مراجع یافت نشد.");
      if (!subService) throw new Error("خدمت انتخاب‌شده یافت نشد.");

      const walletDeduction = validPayments
        .filter((p) => p.paymentMethod === "WALLET")
        .reduce((sum, p) => sum + p.amount, 0);

      if (walletDeduction > client.walletBalance) {
        throw new Error(
          `موجودی کیف پول مراجع (${client.walletBalance.toLocaleString("fa-IR")} تومان) کافی نیست.`
        );
      }

      let nextInvoiceNumber: number | null = null;
      if (ctx.clinic.invoiceNumberAutoEnabled) {
        const lastInv = await tx.invoice.findFirst({
          where: { clinicId: ctx.clinicId, invoiceNumber: { not: null } },
          orderBy: { invoiceNumber: { sort: "desc", nulls: "last" } },
          select: { invoiceNumber: true },
        });
        nextInvoiceNumber = Math.max(
          (lastInv?.invoiceNumber ?? 0) + 1,
          ctx.clinic.invoiceNumberStartFrom
        );
      }

      const invoice = await tx.invoice.create({
        data: {
          clinicId: ctx.clinicId,
          clientId: client.id,
          invoiceNumber: nextInvoiceNumber,
          subTotalAmount: price,
          totalAmount: price,
          status: invoiceStatus,
          paidAmount,
        },
      });

      const providedService = await tx.providedService.create({
        data: {
          invoiceId: invoice.id,
          clientId: client.id,
          subServiceId: subService.id,
          therapistId: input.therapistId || null,
          therapistNameSnapshot: input.therapistName || null,
          createdById: ctx.clinicUserId,
          finalPrice: price,
          clinicNetProfit: price,
          description: input.description || null,
        },
      });

      for (const p of validPayments) {
        await tx.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: p.amount,
            paymentMethod: p.paymentMethod,
            terminalId: p.paymentMethod === "POS" ? p.terminalId || null : null,
            creditProviderId:
              p.paymentMethod === "CREDIT" ? p.creditProviderId || null : null,
            creditProvider:
              p.paymentMethod === "CREDIT"
                ? p.creditProviderTitle || null
                : null,
            creditPrincipal: p.paymentMethod === "CREDIT" ? p.amount : 0,
            status: "COMPLETED",
          },
        });
      }

      if (walletDeduction > 0) {
        await tx.client.update({
          where: { id: client.id },
          data: { walletBalance: { decrement: walletDeduction } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId: client.id,
            type: "DEBIT",
            source: "INVOICE_PAYMENT",
            amount: walletDeduction,
            paymentMethod: "WALLET",
            invoiceId: invoice.id,
            description: `پرداخت فاکتور شماره ${nextInvoiceNumber ?? invoice.id}`,
            createdById: ctx.clinicUserId,
          },
        });
      }

      return {
        invoiceId: invoice.id,
        invoiceNumber: nextInvoiceNumber,
        providedServiceId: providedService.id,
      };
    });

    revalidatePath("/clinic-dashboard/accounting");
    revalidatePath("/clinic-dashboard/clients");

    return {
      success: true,
      invoiceId: result.invoiceId,
      invoiceNumber: result.invoiceNumber,
    };
  } catch (error) {
    console.error("confirmAiCreateService error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "خطا در ثبت نهایی خدمت و فاکتور",
    };
  }
}
