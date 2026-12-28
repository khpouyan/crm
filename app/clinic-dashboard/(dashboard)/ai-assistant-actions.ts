"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { saveMultiServiceInvoiceAction } from "@/app/clinic-dashboard/(dashboard)/clients/actions";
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

/**
 * اتصال مستقیم به هسته رسمی saveMultiServiceInvoiceAction
 * (شامل کارمزد اسنپ‌پی/اعتباری، بیعانه کیف پول، تخفیف، اضافه‌دریافتی، مالیات، کش‌بک، انبار و اعلان‌ها)
 */
export async function confirmAiCreateService(input: {
  clientId: string;
  serviceId: string;
  subServiceId: string;
  subServiceTitle: string;
  therapistId?: string;
  finalPrice: number;
  discountAmount?: number;
  discountReason?: string;
  extraChargeAmount?: number;
  extraChargeReason?: string;
  depositAmount?: number;
  depositServiceTitle?: string;
  applyTax?: boolean;
  description?: string;
  payments?: DraftPaymentItem[];
}) {
  const nowIso = new Date().toISOString();

  return saveMultiServiceInvoiceAction({
    clientId: input.clientId,
    services: [
      {
        serviceId: input.serviceId,
        subServiceId: input.subServiceId,
        performedAt: nowIso,
        finalPrice: Math.max(0, Math.round(Number(input.finalPrice) || 0)),
        attributes: [],
        therapistId: input.therapistId || null,
        assistantIds: [],
        referrerType: "NONE",
        referrerId: null,
        description: input.description,
        consumables: [],
      },
    ],
    discountAmount: Math.max(0, Math.round(Number(input.discountAmount) || 0)),
    discountReason: input.discountReason,
    discountCodeId: null,
    extraChargeAmount: Math.max(
      0,
      Math.round(Number(input.extraChargeAmount) || 0)
    ),
    extraChargeReason: input.extraChargeReason,
    applyTax: Boolean(input.applyTax),
    depositAmount: Math.max(0, Math.round(Number(input.depositAmount) || 0)),
    depositServiceTitle:
      (input.depositAmount || 0) > 0
        ? input.depositServiceTitle || input.subServiceTitle
        : undefined,
    paidAt: nowIso,
    payments: (input.payments || []).map((p) => ({
      paymentMethod: p.paymentMethod,
      amount: Math.max(0, Math.round(Number(p.amount) || 0)),
      terminalId: p.terminalId || null,
      creditProviderId: p.creditProviderId || null,
      creditProvider: p.creditProviderTitle || null,
      trackingCode: null,
    })),
    remainingMode: "DEBT",
    installments: [],
  });
}
