"use server";

import { revalidatePath } from "next/cache";
import { AiModelKind } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { getClinicWalletBalance } from "@/lib/domain/billing/clinic-wallet";
import {
  createClientAction,
  saveMultiServiceInvoiceAction,
} from "@/app/clinic-dashboard/(dashboard)/clients/actions";
import {
  upsertClinicProductAction,
  stockInBatchAction,
  stockOutProductAction,
} from "@/app/clinic-dashboard/(dashboard)/inventory/actions";
import type {
  DraftPaymentItem,
  DraftServiceLineItem,
} from "@/lib/ai/clinic-tools";

/**
 * ذخیره مدل‌های صوتی و تحلیلی منتخب کلینیک (فقط از میان مدل‌های فعال پنل ادمین)
 */
export async function updateClinicAiModelsAction(input: {
  llmModelId?: string;
  sttModelId?: string;
}) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "دسترسی غیرمجاز" };
    }

    const canPersist =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "management.settings");
    if (!canPersist) {
      return {
        success: false,
        error: "شما مجوز تغییر مدل پیش‌فرض کلینیک را ندارید.",
      };
    }

    const updateData: {
      preferredLlmModelId?: string;
      preferredSttModelId?: string;
    } = {};

    if (input.llmModelId) {
      const llm = await prisma.platformAiModel.findFirst({
        where: {
          id: input.llmModelId,
          kind: AiModelKind.LLM,
          isActive: true,
          OR: [{ aiProvider: null }, { aiProvider: { isActive: true } }],
        },
        select: { id: true },
      });
      if (!llm) {
        return {
          success: false,
          error: "مدل تحلیلی انتخاب‌شده در پنل مدیریت فعال نیست.",
        };
      }
      updateData.preferredLlmModelId = llm.id;
    }

    if (input.sttModelId) {
      const stt = await prisma.platformAiModel.findFirst({
        where: {
          id: input.sttModelId,
          kind: AiModelKind.STT,
          isActive: true,
          OR: [{ aiProvider: null }, { aiProvider: { isActive: true } }],
        },
        select: { id: true },
      });
      if (!stt) {
        return {
          success: false,
          error: "مدل صوتی انتخاب‌شده در پنل مدیریت فعال نیست.",
        };
      }
      updateData.preferredSttModelId = stt.id;
    }

    if (Object.keys(updateData).length === 0) {
      return { success: false, error: "مدلی برای ذخیره انتخاب نشده است." };
    }

    const updated = await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: updateData,
      select: {
        preferredLlmModelId: true,
        preferredSttModelId: true,
      },
    });

    revalidatePath("/clinic-dashboard/ai-assistant");
    return {
      success: true,
      preferredLlmModelId: updated.preferredLlmModelId,
      preferredSttModelId: updated.preferredSttModelId,
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ذخیره تنظیمات مدل هوش مصنوعی",
    };
  }
}

/**
 * دریافت مانده لحظه‌ای کیف پول واحد کلینیک (برای همگام‌سازی پس از توقف پردازش)
 */
export async function getClinicAiWalletBalanceAction() {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "دسترسی غیرمجاز" };
    }
    const walletBalance = await getClinicWalletBalance(ctx.clinicId);
    return { success: true, walletBalance };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در دریافت موجودی کیف پول",
    };
  }
}

/**
 * اتصال مستقیم به هسته رسمی createClientAction
 */
export async function confirmAiCreateClient(input: {
  fullName: string;
  nickname?: string;
  gender: "FEMALE" | "MALE";
  phone?: string;
  noPhone?: boolean;
  nationalId?: string;
  noNationalId?: boolean;
  birthDate?: string;
  referralSource?: string;
  referrerType?: "CLIENT" | "STAFF" | "NONE";
  referrerId?: string;
  notes?: string;
}) {
  return createClientAction({
    fullName: input.fullName,
    nickname: input.nickname || null,
    gender: input.gender,
    phone: input.noPhone ? undefined : input.phone,
    noPhone: Boolean(input.noPhone),
    nationalId: input.noNationalId ? undefined : input.nationalId,
    noNationalId: Boolean(input.noNationalId) || !input.nationalId?.trim(),
    birthDate: input.birthDate || null,
    referralSource: input.referralSource || undefined,
    referrerType: input.referrerType || "NONE",
    referrerId: input.referrerId || null,
    notes: input.notes || undefined,
  });
}

/**
 * اتصال مستقیم به هسته رسمی saveMultiServiceInvoiceAction
 * (ثبت یک یا چند سرویس هم‌زمان + کسر خودکار مصرفی‌های دیفالت و اضافی از انبار FEFO/FIFO + پرداخت ترکیبی/اعتباری/کیف پول)
 */
export async function confirmAiCreateService(input: {
  clientId: string;
  services: DraftServiceLineItem[];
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

  const fallbackDepositTitle = input.services
    .map((s) => `${s.serviceTitle} - ${s.subServiceTitle}`)
    .join(" + ");

  return saveMultiServiceInvoiceAction({
    clientId: input.clientId,
    services: input.services.map((srv, idx) => ({
      serviceId: srv.serviceId,
      subServiceId: srv.subServiceId,
      performedAt: nowIso,
      finalPrice: Math.max(0, Math.round(Number(srv.finalPrice) || 0)),
      attributes: srv.attributes || [],
      therapistId: srv.therapistId || null,
      assistantIds: [],
      referrerType: "NONE",
      referrerId: null,
      description: idx === 0 ? input.description : undefined,
      consumables: (srv.consumables || [])
        .filter((c) => Number(c.quantity) > 0)
        .map((c) => ({
          clinicProductId: c.clinicProductId,
          preferredBatchId: null,
          quantity: Number(c.quantity) || 0,
          sellingPrice: Math.max(0, Math.round(Number(c.sellingPrice) || 0)),
        })),
    })),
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
        ? input.depositServiceTitle || fallbackDepositTitle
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

/**
 * اتصال مستقیم به هسته رسمی تعریف/ویرایش کالای انبار
 */
export async function confirmAiUpsertProduct(input: {
  id?: string;
  name: string;
  code?: string;
  unit: string;
  packageUnit?: string;
  unitsPerPackage: number;
  alertThreshold: number;
}) {
  return upsertClinicProductAction({
    id: input.id,
    name: input.name,
    code: input.code,
    unit: input.unit,
    packageUnit: input.packageUnit,
    unitsPerPackage: input.unitsPerPackage,
    alertThreshold: input.alertThreshold,
  });
}

/**
 * اتصال مستقیم به هسته رسمی ورود کالا به انبار (شامل تبدیل بسته و تسویه خودکار کسری‌های قبلی)
 */
export async function confirmAiStockIn(input: {
  clinicProductId: string;
  entryMode: "UNIT" | "PACKAGE";
  quantity: number;
  purchasePrice: number;
  sellingPrice?: number;
  expirationDate?: string;
  exclusiveSubServiceId?: string;
  exclusiveTherapistId?: string;
}) {
  return stockInBatchAction({
    clinicProductId: input.clinicProductId,
    entryMode: input.entryMode,
    quantity: input.quantity,
    purchasePrice: input.purchasePrice,
    sellingPrice:
      input.sellingPrice && input.sellingPrice > 0 ? input.sellingPrice : null,
    expirationDate: input.expirationDate || null,
    exclusiveSubServiceId: input.exclusiveSubServiceId || null,
    exclusiveTherapistId: input.exclusiveTherapistId || null,
  });
}

/**
 * اتصال مستقیم به هسته رسمی خروج دستی کالا از انبار (کسر FEFO/FIFO)
 */
export async function confirmAiStockOut(input: {
  clinicProductId: string;
  quantity: number;
  sellingPrice?: number;
  reason?: string;
}) {
  return stockOutProductAction({
    clinicProductId: input.clinicProductId,
    quantity: input.quantity,
    sellingPrice:
      input.sellingPrice && input.sellingPrice > 0 ? input.sellingPrice : null,
    reason: input.reason,
  });
}
