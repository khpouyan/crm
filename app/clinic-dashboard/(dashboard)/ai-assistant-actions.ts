"use server";

import {
  createClientAction,
  saveMultiServiceInvoiceAction,
} from "@/app/clinic-dashboard/(dashboard)/clients/actions";
import {
  upsertClinicProductAction,
  stockInBatchAction,
  stockOutProductAction,
} from "@/app/clinic-dashboard/(dashboard)/inventory/actions";
import type { DraftPaymentItem } from "@/lib/ai/clinic-tools";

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
