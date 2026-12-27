// app/clinic-dashboard/(dashboard)/clients/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import {
  hasPermission,
  canAccessServiceCategory,
} from "@/lib/permissions";
import { normalizeIranPhone, isValidIranPhone } from "@/lib/localization/iranian-mobile";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { calculateInvoiceFinancials } from "@/lib/domain/accounting/invoice-calculator";
import {
  evaluateDiscountCode,
  calculateInvoiceCashback,
} from "@/lib/domain/discounts/discount-engine";
import { dispatchClientNotification } from "@/lib/integrations/notifications/dispatcher";

export interface CreateClientInput {
  fullName: string;
  nickname?: string | null;
  fileNumber?: number | null;
  gender: "FEMALE" | "MALE";
  phone?: string;
  noPhone?: boolean;
  birthDate?: string | null;
  nationalId?: string;
  noNationalId?: boolean;
  referralSource?: string;
  referrerType?: "CLIENT" | "STAFF" | "NONE";
  referrerId?: string | null;
  notes?: string;
}

export async function createClientAction(input: CreateClientInput) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.create")) {
    return { success: false, error: "شما مجوز ثبت پرونده جدید ندارید." };
  }

  const fullName = input.fullName?.trim();
  if (!fullName) {
    return { success: false, error: "نام و نام خانوادگی مراجعه‌کننده الزامی است." };
  }

  const cleanNickname = input.nickname?.trim() || null;

  let normalizedPhone = "";
  if (input.noPhone) {
    normalizedPhone = `NO_PHONE_${ctx.clinicId.slice(0, 6)}_${Date.now()}`;
  } else {
    const rawPhone = normalizePersianDigits(input.phone || "").trim();
    if (!rawPhone || !isValidIranPhone(rawPhone)) {
      return { success: false, error: "شماره موبایل واردشده معتبر نیست." };
    }
    normalizedPhone = normalizeIranPhone(rawPhone);
  }

  const cleanNationalId = input.noNationalId
    ? null
    : normalizePersianDigits(input.nationalId || "").trim() || null;

  if (!input.noNationalId && (!cleanNationalId || cleanNationalId.length !== 10)) {
    return {
      success: false,
      error: "کد ملی باید ۱۰ رقم باشد یا گزینه فاقد کد ملی را انتخاب کنید.",
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const clinicSettings = await tx.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: {
          fileNumberAutoEnabled: true,
          fileNumberStartFrom: true,
        },
      });

      if (!input.noPhone && normalizedPhone) {
        const duplicatePhoneClient = await tx.client.findFirst({
          where: {
            clinicId: ctx.clinicId,
            user: { phone: normalizedPhone },
          },
          select: {
            id: true,
            fullName: true,
            fileNumber: true,
            user: { select: { fullName: true } },
          },
        });
        if (duplicatePhoneClient) {
          const displayDupName =
            duplicatePhoneClient.fullName ||
            duplicatePhoneClient.user.fullName ||
            "بدون نام";
          throw new Error(
            `این شماره تماس قبلاً در پرونده «${displayDupName}»${
              duplicatePhoneClient.fileNumber
                ? ` (شماره پرونده ${duplicatePhoneClient.fileNumber})`
                : ""
            } در همین کلینیک ثبت شده است.`
          );
        }
      }

      if (!input.noNationalId && cleanNationalId) {
        const duplicateNationalIdClient = await tx.client.findFirst({
          where: {
            clinicId: ctx.clinicId,
            user: { nationalId: cleanNationalId },
          },
          select: {
            id: true,
            fullName: true,
            fileNumber: true,
            user: { select: { fullName: true } },
          },
        });
        if (duplicateNationalIdClient) {
          const displayDupName =
            duplicateNationalIdClient.fullName ||
            duplicateNationalIdClient.user.fullName ||
            "بدون نام";
          throw new Error(
            `این کد ملی قبلاً در پرونده «${displayDupName}»${
              duplicateNationalIdClient.fileNumber
                ? ` (شماره پرونده ${duplicateNationalIdClient.fileNumber})`
                : ""
            } در همین کلینیک ثبت شده است.`
          );
        }
      }

      let targetFileNumber: number | null = input.fileNumber ?? null;
      const autoFileEnabled = clinicSettings?.fileNumberAutoEnabled ?? true;
      const startFrom = clinicSettings?.fileNumberStartFrom ?? 1001;

      if (!targetFileNumber && autoFileEnabled) {
        const lastClient = await tx.client.findFirst({
          where: { clinicId: ctx.clinicId, fileNumber: { not: null } },
          orderBy: { fileNumber: "desc" },
          select: { fileNumber: true },
        });
        targetFileNumber = lastClient?.fileNumber
          ? Math.max(lastClient.fileNumber + 1, startFrom)
          : startFrom;
      }

      if (targetFileNumber) {
        const existingFile = await tx.client.findFirst({
          where: { clinicId: ctx.clinicId, fileNumber: targetFileNumber },
        });
        if (existingFile) {
          throw new Error(`شماره پرونده ${targetFileNumber} قبلاً ثبت شده است.`);
        }
      }

      let user = await tx.user.findUnique({
        where: { phone: normalizedPhone },
      });

      if (!user && cleanNationalId) {
        user = await tx.user.findUnique({
          where: { nationalId: cleanNationalId },
        });
      }

      if (!user) {
        user = await tx.user.create({
          data: {
            phone: normalizedPhone,
            fullName,
            nationalId: cleanNationalId,
          },
        });
      } else {
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            fullName: user.fullName || fullName,
            nationalId: user.nationalId || cleanNationalId,
          },
        });
      }

      const existingClient = await tx.client.findUnique({
        where: {
          userId_clinicId: {
            userId: user.id,
            clinicId: ctx.clinicId,
          },
        },
      });

      if (existingClient) {
        throw new Error("پرونده این مراجعه‌کننده قبلاً در کلینیک ثبت شده است.");
      }

      return tx.client.create({
        data: {
          userId: user.id,
          clinicId: ctx.clinicId,
          fullName,
          fileNumber: targetFileNumber,
          nickname: cleanNickname,
          gender: input.gender,
          birthDate: input.birthDate ? new Date(input.birthDate) : null,
          referralSource: input.referralSource || null,
          referrerClientId:
            input.referrerType === "CLIENT" && input.referrerId
              ? input.referrerId
              : null,
          referrerStaffId:
            input.referrerType === "STAFF" && input.referrerId
              ? input.referrerId
              : null,
          notes: input.notes?.trim() || null,
        },
      });
    });

    try {
      const clinicInfo = await prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { name: true },
      });
      const clinicName = clinicInfo?.name || "کلینیک";
      const displayName = result.fullName || fullName;

      await dispatchClientNotification({
        userId: result.userId,
        clinicId: ctx.clinicId,
        clientId: result.id,
        type: "GENERAL",
        templateCategoryKey: "FILE_REGISTERED",
        templateVariables: {
          clientName: displayName,
          clinicName,
          fileNumber: result.fileNumber ?? "",
        },
        title: "خوش آمدید",
        body: `${displayName} عزیز، پرونده شما در ${clinicName} ایجاد شد.`,
        url: `/dashboard/clinics/${ctx.clinicId}`,
      });
    } catch (notifyErr) {
      console.error("createClientAction welcome notification error:", notifyErr);
    }

    revalidatePath("/clinic-dashboard/clients");
    return { success: true, clientId: result.id };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "خطا در ثبت پرونده مراجعه‌کننده.";
    return { success: false, error: message };
  }
}

export async function updateClientMetaAction(
  clientId: string,
  data: { tag?: string | null; notes?: string | null }
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست نامعتبر است." };
  if (!hasPermission(ctx.clinicUser, "patients.edit")) {
    return { success: false, error: "مجوز ویرایش پرونده ندارید." };
  }

  await prisma.client.updateMany({
    where: { id: clientId, clinicId: ctx.clinicId },
    data: {
      ...(data.tag !== undefined ? { tag: data.tag } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
  });

  revalidatePath("/clinic-dashboard/clients");
  revalidatePath(`/clinic-dashboard/clients/${clientId}`);
  return { success: true };
}

async function restoreConsumablesToInventory(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  consumables: {
    clinicProductId: string;
    productBatchId: string | null;
    quantity: number;
  }[]
) {
  for (const cons of consumables) {
    if (cons.quantity <= 0) continue;

    if (cons.productBatchId) {
      const batchExists = await tx.productBatch.findUnique({
        where: { id: cons.productBatchId },
        select: { id: true },
      });

      if (batchExists) {
        await tx.productBatch.update({
          where: { id: cons.productBatchId },
          data: { quantity: { increment: cons.quantity } },
        });
        continue;
      }
    }

    const fallbackBatch = await tx.productBatch.findFirst({
      where: { clinicProductId: cons.clinicProductId },
      orderBy: { createdAt: "desc" },
    });

    if (fallbackBatch) {
      await tx.productBatch.update({
        where: { id: fallbackBatch.id },
        data: { quantity: { increment: cons.quantity } },
      });
    }
  }
}

export type ValidateDiscountCodeResult =
  | {
      success: false;
      error: string;
      errors?: string[];
    }
  | {
      success: true;
      discountCodeId: string;
      code: string;
      title: string;
      discountAmount: number;
      allowWithCashback: boolean;
    };

export async function validateInvoiceDiscountCodeAction(input: {
  code: string;
  clientId: string;
  invoiceSubTotal: number;
  excludeInvoiceId?: string;
  lines: {
    serviceId: string;
    subServiceId: string;
    finalPrice: number;
    therapistId?: string | null;
    performedAt?: string;
  }[];
}): Promise<ValidateDiscountCodeResult> {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  const normalizedCode = normalizePersianDigits(input.code || "")
    .trim()
    .toUpperCase();
  if (!normalizedCode) {
    return { success: false, error: "لطفاً کد تخفیف را وارد کنید." };
  }

  const discountCode = await prisma.discountCode.findFirst({
    where: {
      clinicId: ctx.clinicId,
      code: normalizedCode,
    },
    include: {
      services: { select: { id: true } },
      subServices: { select: { id: true } },
      clients: { select: { id: true } },
      staffs: { select: { id: true } },
    },
  });

  if (!discountCode) {
    return { success: false, error: "کد تخفیف واردشده معتبر نیست." };
  }

  const clientUsageCount = await prisma.discountRedemption.count({
    where: {
      clinicId: ctx.clinicId,
      discountCodeId: discountCode.id,
      clientId: input.clientId,
      ...(input.excludeInvoiceId
        ? { invoiceId: { not: input.excludeInvoiceId } }
        : {}),
    },
  });

  const effectiveUsedCount = input.excludeInvoiceId
    ? Math.max(
        0,
        discountCode.usedCount -
          (await prisma.discountRedemption.count({
            where: {
              discountCodeId: discountCode.id,
              invoiceId: input.excludeInvoiceId,
            },
          }))
      )
    : discountCode.usedCount;

  const evalResult = evaluateDiscountCode({
    rule: {
      id: discountCode.id,
      code: discountCode.code,
      title: discountCode.title,
      type: discountCode.type,
      value: discountCode.value,
      minDiscountAmount: discountCode.minDiscountAmount,
      maxDiscountAmount: discountCode.maxDiscountAmount,
      validFrom: discountCode.validFrom,
      validTo: discountCode.validTo,
      serviceDateFrom: discountCode.serviceDateFrom,
      serviceDateTo: discountCode.serviceDateTo,
      minInvoiceAmount: discountCode.minInvoiceAmount,
      maxUsageCount: discountCode.maxUsageCount,
      maxUsagePerClient: discountCode.maxUsagePerClient,
      usedCount: effectiveUsedCount,
      minServicePrice: discountCode.minServicePrice,
      maxServicePrice: discountCode.maxServicePrice,
      minServiceCount: discountCode.minServiceCount,
      maxServiceCount: discountCode.maxServiceCount,
      allowWithCashback: discountCode.allowWithCashback,
      isActive: discountCode.isActive,
      serviceIds: discountCode.services.map((s) => s.id),
      subServiceIds: discountCode.subServices.map((s) => s.id),
      clientIds: discountCode.clients.map((c) => c.id),
      staffIds: discountCode.staffs.map((s) => s.id),
    },
    clientId: input.clientId,
    clientUsageCount,
    invoiceSubTotal: input.invoiceSubTotal,
    lines: input.lines.map((l) => ({
      serviceId: l.serviceId,
      subServiceId: l.subServiceId,
      finalPrice: l.finalPrice,
      therapistId: l.therapistId,
      performedAt: l.performedAt ? new Date(l.performedAt) : undefined,
    })),
  });

  if (!evalResult.valid) {
    return {
      success: false,
      error: evalResult.error || "کد تخفیف قابل اعمال نیست.",
      errors: evalResult.errors,
    };
  }

  return {
    success: true,
    discountCodeId: discountCode.id,
    code: discountCode.code,
    title: discountCode.title,
    discountAmount: evalResult.discountAmount,
    allowWithCashback: discountCode.allowWithCashback,
  };
}

export interface ServiceConsumableItemInput {
  clinicProductId: string;
  preferredBatchId?: string | null;
  quantity: number;
  sellingPrice: number;
}

export interface InvoicePaymentItemInput {
  paymentMethod: "POS" | "CASH" | "CARD_TO_CARD" | "WALLET" | "CREDIT";
  amount: number;
  terminalId?: string | null;
  creditProviderId?: string | null;
  creditProvider?: string | null;
  trackingCode?: string | null;
}

export interface InvoiceInstallmentItemInput {
  amount: number;
  dueDate: string;
  isCheck: boolean;
  checkNumber?: string | null;
}

export interface SaveWizardInvoiceInput {
  invoiceId?: string;
  clientId: string;
  services: {
    serviceId: string;
    subServiceId: string;
    performedAt: string;
    finalPrice: number;
    attributes: { key: string; value: string }[];
    therapistId?: string | null;
    assistantIds: string[];
    referrerType: "NONE" | "STAFF" | "CLIENT";
    referrerId?: string | null;
    description?: string;
    consumables: ServiceConsumableItemInput[];
  }[];
  discountAmount: number;
  discountReason?: string;
  discountCodeId?: string | null;
  extraChargeAmount: number;
  extraChargeReason?: string;
  applyTax?: boolean;
  taxAmount?: number;
  depositAmount: number;
  depositServiceTitle?: string;
  paidAt: string;
  payments: InvoicePaymentItemInput[];
  remainingMode: "PAID" | "DEBT" | "INSTALLMENT";
  installments: InvoiceInstallmentItemInput[];
}

export async function saveMultiServiceInvoiceAction(
  input: SaveWizardInvoiceInput
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  const requiredPerm = input.invoiceId ? "services.edit" : "services.create";
  if (!hasPermission(ctx.clinicUser, requiredPerm)) {
    return { success: false, error: "مجوز انجام این عملیات را ندارید." };
  }

  for (const srv of input.services) {
    if (!canAccessServiceCategory(ctx.clinicUser, requiredPerm, srv.serviceId)) {
      return {
        success: false,
        error: "شما مجوز ثبت/ویرایش یکی از دسته‌بندی‌های انتخاب‌شده را ندارید.",
      };
    }
  }

  if (
    input.discountAmount > 0 &&
    !hasPermission(ctx.clinicUser, "other.discounts") &&
    !ctx.clinicUser.isOwner
  ) {
    return { success: false, error: "شما مجوز اعمال تخفیف ندارید." };
  }

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const [client, clinic] = await Promise.all([
        tx.client.findFirst({
          where: { id: input.clientId, clinicId: ctx.clinicId },
        }),
        tx.clinic.findUnique({
          where: { id: ctx.clinicId },
          select: {
            vatPercent: true,
            invoiceNumberAutoEnabled: true,
            invoiceNumberStartFrom: true,
            fileCompletenessConfig: true,
          },
        }),
      ]);
      if (!client) throw new Error("پرونده مراجع یافت نشد.");

      const catalogServices = await tx.service.findMany({
        where: {
          clinicId: ctx.clinicId,
          id: { in: Array.from(new Set(input.services.map((s) => s.serviceId))) },
        },
        select: { id: true, title: true, taxEnabled: true },
      });
      const taxEnabledMap = new Map(catalogServices.map((s) => [s.id, s.taxEnabled]));
      const serviceTitleMap = new Map(catalogServices.map((s) => [s.id, s.title]));

      const subServiceIds = Array.from(
        new Set(input.services.map((s) => s.subServiceId).filter(Boolean))
      );
      const catalogSubServices =
        subServiceIds.length > 0
          ? await tx.subService.findMany({
              where: { id: { in: subServiceIds } },
              select: { id: true, title: true },
            })
          : [];
      const subServiceTitleMap = new Map(
        catalogSubServices.map((s) => [s.id, s.title])
      );

      let effectiveWalletBalance = client.walletBalance;
      let existingInvoiceNumber: number | null = null;
      let existingPaidAt: Date | null = null;

      if (input.invoiceId) {
        const oldInvoice = await tx.invoice.findFirst({
          where: {
            id: input.invoiceId,
            clientId: client.id,
            clinicId: ctx.clinicId,
          },
          include: {
            providedServices: { include: { usedConsumables: true } },
            payments: { orderBy: { createdAt: "asc" } },
            discountRedemptions: true,
          },
        });
        if (!oldInvoice) throw new Error("فاکتور مورد نظر جهت ویرایش یافت نشد.");

        existingInvoiceNumber = oldInvoice.invoiceNumber;
        existingPaidAt =
          oldInvoice.payments[0]?.paidAt ??
          oldInvoice.payments[0]?.createdAt ??
          oldInvoice.createdAt;

        for (const oldSrv of oldInvoice.providedServices) {
          await restoreConsumablesToInventory(tx, oldSrv.usedConsumables);
        }

        if (oldInvoice.discountRedemptions.length > 0) {
          for (const red of oldInvoice.discountRedemptions) {
            await tx.discountCode.updateMany({
              where: { id: red.discountCodeId, usedCount: { gt: 0 } },
              data: { usedCount: { decrement: 1 } },
            });
          }
          await tx.discountRedemption.deleteMany({
            where: { invoiceId: oldInvoice.id },
          });
        }

        const oldWalletSpent = oldInvoice.payments
          .filter((p) => p.paymentMethod === "WALLET")
          .reduce((sum, p) => sum + p.amount, 0);

        const oldDepositCredited = oldInvoice.depositAmount || 0;
        const oldCashbackCredited =
          oldInvoice.cashbackCredited && oldInvoice.cashbackAmount > 0
            ? oldInvoice.cashbackAmount
            : 0;

        if (oldCashbackCredited > 0) {
          await tx.walletTransaction.create({
            data: {
              clientId: client.id,
              type: "CASHBACK_REVERSAL",
              source: "CASHBACK_REVERSAL",
              amount: oldCashbackCredited,
              invoiceId: oldInvoice.id,
              paymentMethod: "CASHBACK",
              description: `برگشت کش‌بک بابت ویرایش فاکتور #${oldInvoice.invoiceNumber ?? ""}`,
              createdById: ctx.clinicUserId,
            },
          });
        }

        const walletDelta = oldWalletSpent - oldDepositCredited - oldCashbackCredited;

        if (walletDelta !== 0) {
          effectiveWalletBalance += walletDelta;
          await tx.client.update({
            where: { id: client.id },
            data: { walletBalance: { increment: walletDelta } },
          });
        }

        await tx.providedService.deleteMany({
          where: { invoiceId: oldInvoice.id },
        });
        await tx.payment.deleteMany({
          where: { invoiceId: oldInvoice.id },
        });
        await tx.invoiceInstallment.deleteMany({
          where: { invoiceId: oldInvoice.id },
        });
      }

      let appliedDiscountCodeId: string | null = null;
      let appliedDiscountAllowsCashback = false;
      let effectiveDiscountAmount = input.discountAmount;
      let effectiveDiscountReason = input.discountReason?.trim() || null;

      if (input.discountCodeId) {
        const dCode = await tx.discountCode.findFirst({
          where: { id: input.discountCodeId, clinicId: ctx.clinicId },
          include: {
            services: { select: { id: true } },
            subServices: { select: { id: true } },
            clients: { select: { id: true } },
            staffs: { select: { id: true } },
          },
        });
        if (!dCode) {
          throw new Error("کد تخفیف انتخاب‌شده یافت نشد.");
        }

        const clientUsageCount = await tx.discountRedemption.count({
          where: {
            clinicId: ctx.clinicId,
            discountCodeId: dCode.id,
            clientId: client.id,
          },
        });

        const servicesSubTotal = input.services.reduce(
          (sum, s) =>
            sum +
            Math.max(0, Math.round(s.finalPrice)) +
            s.consumables.reduce(
              (cSum, c) => cSum + Math.round((c.quantity || 0) * (c.sellingPrice || 0)),
              0
            ),
          0
        );

        const evalRes = evaluateDiscountCode({
          rule: {
            id: dCode.id,
            code: dCode.code,
            title: dCode.title,
            type: dCode.type,
            value: dCode.value,
            minDiscountAmount: dCode.minDiscountAmount,
            maxDiscountAmount: dCode.maxDiscountAmount,
            validFrom: dCode.validFrom,
            validTo: dCode.validTo,
            serviceDateFrom: dCode.serviceDateFrom,
            serviceDateTo: dCode.serviceDateTo,
            minInvoiceAmount: dCode.minInvoiceAmount,
            maxUsageCount: dCode.maxUsageCount,
            maxUsagePerClient: dCode.maxUsagePerClient,
            usedCount: dCode.usedCount,
            minServicePrice: dCode.minServicePrice,
            maxServicePrice: dCode.maxServicePrice,
            minServiceCount: dCode.minServiceCount,
            maxServiceCount: dCode.maxServiceCount,
            allowWithCashback: dCode.allowWithCashback,
            isActive: dCode.isActive,
            serviceIds: dCode.services.map((s) => s.id),
            subServiceIds: dCode.subServices.map((s) => s.id),
            clientIds: dCode.clients.map((c) => c.id),
            staffIds: dCode.staffs.map((s) => s.id),
          },
          clientId: client.id,
          clientUsageCount,
          invoiceSubTotal: servicesSubTotal,
          lines: input.services.map((s) => ({
            serviceId: s.serviceId,
            subServiceId: s.subServiceId,
            finalPrice: s.finalPrice,
            therapistId: s.therapistId,
            performedAt: new Date(s.performedAt),
          })),
        });

        if (!evalRes.valid) {
          throw new Error(evalRes.error || "کد تخفیف معتبر نیست.");
        }

        appliedDiscountCodeId = dCode.id;
        appliedDiscountAllowsCashback = dCode.allowWithCashback;
        effectiveDiscountAmount = evalRes.discountAmount;
        if (!effectiveDiscountReason) {
          effectiveDiscountReason = `کد تخفیف ${dCode.code} (${dCode.title})`;
        }
      }

      const creditProviders = await tx.clinicCreditProvider.findMany({
        where: { clinicId: ctx.clinicId },
      });
      const activeTerminalsCount = await tx.paymentTerminal.count({
        where: { clinicId: ctx.clinicId, isActive: true },
      });

      const calc = calculateInvoiceFinancials({
        services: input.services.map((s) => ({
          finalPrice: s.finalPrice,
          taxEnabled: Boolean(taxEnabledMap.get(s.serviceId)),
          consumables: s.consumables.map((c) => ({
            quantity: c.quantity,
            sellingPrice: c.sellingPrice,
          })),
        })),
        discountAmount: effectiveDiscountAmount,
        extraChargeAmount: input.extraChargeAmount,
        depositAmount: input.depositAmount,
        depositServiceSelected: Boolean(input.depositServiceTitle?.trim()),
        vatPercent: clinic?.vatPercent ?? 0,
        applyTax: Boolean(input.applyTax),
        payments: input.payments,
        remainingMode:
          input.remainingMode === "PAID" ? "DEBT" : input.remainingMode,
        installments: input.installments,
        creditProviders,
        clientWalletBalance: effectiveWalletBalance,
        hasActiveTerminals: activeTerminalsCount > 0,
      });

      if (calc.validationError) {
        throw new Error(calc.validationError);
      }

      const configObj =
        clinic?.fileCompletenessConfig &&
        typeof clinic.fileCompletenessConfig === "object" &&
        !Array.isArray(clinic.fileCompletenessConfig)
          ? (clinic.fileCompletenessConfig as Record<string, unknown>)
          : {};
      const discountSettings =
        configObj.discountSettings && typeof configObj.discountSettings === "object"
          ? (configObj.discountSettings as { allowCombineWithCashback?: boolean })
          : {};
      const clinicAllowCombine =
        Boolean(discountSettings.allowCombineWithCashback) ||
        appliedDiscountAllowsCashback;

      const activeCashbackRules = await tx.cashbackRule.findMany({
        where: { clinicId: ctx.clinicId, isActive: true },
        include: {
          services: { select: { id: true } },
          subServices: { select: { id: true } },
        },
      });

      const cashbackCalc = calculateInvoiceCashback({
        rules: activeCashbackRules.map((r) => ({
          id: r.id,
          title: r.title,
          type: r.type,
          value: r.value,
          maxCashbackAmount: r.maxCashbackAmount,
          validFrom: r.validFrom,
          validTo: r.validTo,
          allowWithDiscountCode: r.allowWithDiscountCode,
          isActive: r.isActive,
          serviceIds: r.services.map((s) => s.id),
          subServiceIds: r.subServices.map((s) => s.id),
        })),
        lines: input.services.map((s) => ({
          serviceId: s.serviceId,
          subServiceId: s.subServiceId,
          finalPrice: s.finalPrice,
          therapistId: s.therapistId,
          performedAt: new Date(s.performedAt),
        })),
        hasAppliedDiscountCode: Boolean(appliedDiscountCodeId),
        clinicAllowCombine,
      });

      const shouldCreditCashbackNow =
        calc.status === "PAID" && cashbackCalc.totalCashback > 0;

      const invoiceAutoEnabled = clinic?.invoiceNumberAutoEnabled ?? true;
      const invoiceStartFrom = clinic?.invoiceNumberStartFrom ?? 150001;

      let resolvedInvoiceNumber: number | null = existingInvoiceNumber;
      if (!resolvedInvoiceNumber && invoiceAutoEnabled) {
        const lastInv = await tx.invoice.findFirst({
          where: { clinicId: ctx.clinicId, invoiceNumber: { not: null } },
          orderBy: { invoiceNumber: "desc" },
          select: { invoiceNumber: true },
        });
        resolvedInvoiceNumber = lastInv?.invoiceNumber
          ? Math.max(lastInv.invoiceNumber + 1, invoiceStartFrom)
          : invoiceStartFrom;
      }

      const invoice = input.invoiceId
        ? await tx.invoice.update({
            where: { id: input.invoiceId },
            data: {
              subTotalAmount: calc.subTotal,
              discountAmount: calc.discountAmount,
              discountReason: effectiveDiscountReason,
              discountCodeId: appliedDiscountCodeId,
              extraChargeAmount: calc.extraChargeAmount,
              extraChargeReason: input.extraChargeReason?.trim() || null,
              taxAmount: calc.taxAmount,
              depositAmount: calc.depositAmount,
              depositServiceTitle:
                calc.depositAmount > 0
                  ? input.depositServiceTitle?.trim() || null
                  : null,
              creditFeeAmount: calc.creditFeeTotal,
              totalAmount: calc.finalTotal,
              paidAmount: calc.paidSum,
              cashbackAmount: cashbackCalc.totalCashback,
              cashbackCredited: shouldCreditCashbackNow,
              status: calc.status,
            },
          })
        : await tx.invoice.create({
            data: {
              clinicId: ctx.clinicId,
              clientId: client.id,
              invoiceNumber: resolvedInvoiceNumber,
              subTotalAmount: calc.subTotal,
              discountAmount: calc.discountAmount,
              discountReason: effectiveDiscountReason,
              discountCodeId: appliedDiscountCodeId,
              extraChargeAmount: calc.extraChargeAmount,
              extraChargeReason: input.extraChargeReason?.trim() || null,
              taxAmount: calc.taxAmount,
              depositAmount: calc.depositAmount,
              depositServiceTitle:
                calc.depositAmount > 0
                  ? input.depositServiceTitle?.trim() || null
                  : null,
              creditFeeAmount: calc.creditFeeTotal,
              totalAmount: calc.finalTotal,
              paidAmount: calc.paidSum,
              cashbackAmount: cashbackCalc.totalCashback,
              cashbackCredited: shouldCreditCashbackNow,
              status: calc.status,
            },
          });

      if (appliedDiscountCodeId) {
        await tx.discountRedemption.create({
          data: {
            clinicId: ctx.clinicId,
            discountCodeId: appliedDiscountCodeId,
            invoiceId: invoice.id,
            clientId: client.id,
            discountAmount: calc.discountAmount,
          },
        });
        await tx.discountCode.update({
          where: { id: appliedDiscountCodeId },
          data: { usedCount: { increment: 1 } },
        });
      }

      let servicesBasePriceSum = 0;

      for (const srv of input.services) {
        let therapistNameSnapshot: string | null = null;
        if (srv.therapistId) {
          const therapist = await tx.clinicUser.findUnique({
            where: { id: srv.therapistId },
            include: { user: { select: { fullName: true } } },
          });
          therapistNameSnapshot = therapist?.user?.fullName || null;
        }

        let totalConsumableCost = 0;
        const usedConsumablesData: {
          clinicProductId: string;
          productBatchId: string | null;
          quantity: number;
          sellingPrice: number | null;
          unitCost: number;
        }[] = [];

        for (const cons of srv.consumables) {
          if (cons.quantity <= 0) continue;

          const batches = await tx.productBatch.findMany({
            where: {
              clinicProductId: cons.clinicProductId,
              quantity: { gt: 0 },
              clinicProduct: { clinicId: ctx.clinicId },
            },
            orderBy: [{ expirationDate: "asc" }, { createdAt: "asc" }],
          });

          const sortedBatches = [...batches].sort((a, b) => {
            if (cons.preferredBatchId) {
              if (a.id === cons.preferredBatchId) return -1;
              if (b.id === cons.preferredBatchId) return 1;
            }
            const aExact =
              a.exclusiveSubServiceId === srv.subServiceId &&
              a.exclusiveTherapistId === srv.therapistId;
            const bExact =
              b.exclusiveSubServiceId === srv.subServiceId &&
              b.exclusiveTherapistId === srv.therapistId;
            if (aExact !== bExact) return aExact ? -1 : 1;
            return 0;
          });

          let rem = cons.quantity;
          for (const batch of sortedBatches) {
            if (rem <= 0) break;
            const take = Math.min(batch.quantity, rem);
            await tx.productBatch.update({
              where: { id: batch.id },
              data: { quantity: { decrement: take } },
            });
            totalConsumableCost += Math.round(take * batch.purchasePrice);
            usedConsumablesData.push({
              clinicProductId: cons.clinicProductId,
              productBatchId: batch.id,
              quantity: take,
              sellingPrice:
                cons.sellingPrice > 0 ? Math.round(cons.sellingPrice) : null,
              unitCost: batch.purchasePrice,
            });
            rem -= take;
          }

          if (rem > 0) {
            const latestBatchForCost = await tx.productBatch.findFirst({
              where: {
                clinicProductId: cons.clinicProductId,
                clinicProduct: { clinicId: ctx.clinicId },
              },
              orderBy: { createdAt: "desc" },
              select: { purchasePrice: true },
            });

            const estimatedUnitCost = latestBatchForCost?.purchasePrice ?? 0;
            totalConsumableCost += Math.round(rem * estimatedUnitCost);

            usedConsumablesData.push({
              clinicProductId: cons.clinicProductId,
              productBatchId: null,
              quantity: rem,
              sellingPrice:
                cons.sellingPrice > 0 ? Math.round(cons.sellingPrice) : null,
              unitCost: estimatedUnitCost,
            });
          }
        }

        const rev = Math.max(0, Math.round(srv.finalPrice));
        servicesBasePriceSum += rev;
        await tx.providedService.create({
          data: {
            invoiceId: invoice.id,
            clientId: client.id,
            subServiceId: srv.subServiceId,
            therapistId: srv.therapistId || null,
            therapistNameSnapshot,
            referrerId:
              srv.referrerType === "STAFF" && srv.referrerId
                ? srv.referrerId
                : null,
            referrerClientId:
              srv.referrerType === "CLIENT" && srv.referrerId
                ? srv.referrerId
                : null,
            createdById: ctx.clinicUserId,
            performedAt: new Date(srv.performedAt),
            finalPrice: rev,
            attributes: srv.attributes,
            description: srv.description?.trim() || null,
            clinicNetProfit: Math.max(0, rev - totalConsumableCost),
            assistants:
              srv.assistantIds.length > 0
                ? { connect: srv.assistantIds.map((id) => ({ id })) }
                : undefined,
            usedConsumables:
              usedConsumablesData.length > 0
                ? { create: usedConsumablesData }
                : undefined,
          },
        });
      }

      const parsedInputPaidAt = input.paidAt ? new Date(input.paidAt) : null;
      const paidAtDate =
        parsedInputPaidAt && !Number.isNaN(parsedInputPaidAt.getTime())
          ? parsedInputPaidAt
          : existingPaidAt ?? new Date();

      for (let i = 0; i < input.payments.length; i++) {
        const pay = input.payments[i];
        if ((Number(pay.amount) || 0) <= 0) continue;

        const creditInfo = calc.creditBreakdown[i];
        await tx.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: creditInfo ? creditInfo.totalCharge : Math.round(pay.amount),
            paymentMethod: pay.paymentMethod,
            terminalId:
              pay.paymentMethod === "POS" ? pay.terminalId || null : null,
            creditProviderId:
              pay.paymentMethod === "CREDIT"
                ? pay.creditProviderId || null
                : null,
            creditProvider:
              pay.paymentMethod === "CREDIT"
                ? creditInfo?.providerTitle || pay.creditProvider || null
                : null,
            creditPrincipal: creditInfo?.principal ?? 0,
            creditClientFee: creditInfo?.clientFee ?? 0,
            creditClinicCost: creditInfo?.clinicCost ?? 0,
            trackingCode: pay.trackingCode?.trim() || null,
            status: "COMPLETED",
            paidAt: paidAtDate,
          },
        });
      }

      const invoiceLabel = resolvedInvoiceNumber ? `#${resolvedInvoiceNumber}` : "";

      if (calc.walletUsedTotal > 0) {
        await tx.client.update({
          where: { id: client.id },
          data: { walletBalance: { decrement: calc.walletUsedTotal } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId: client.id,
            type: "WITHDRAW",
            source: "INVOICE_PAYMENT",
            invoiceId: invoice.id,
            amount: calc.walletUsedTotal,
            paymentMethod: "INVOICE_PAYMENT",
            description: `${input.invoiceId ? "ویرایش پرداخت" : "پرداخت"} فاکتور ${invoiceLabel}`.trim(),
            createdById: ctx.clinicUserId,
          },
        });
      }

      if (calc.depositAmount > 0) {
        await tx.client.update({
          where: { id: client.id },
          data: { walletBalance: { increment: calc.depositAmount } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId: client.id,
            type: "DEPOSIT",
            source: "DEPOSIT",
            invoiceId: invoice.id,
            amount: calc.depositAmount,
            paymentMethod: "DEPOSIT",
            description: `بیعانه بابت سرویس «${input.depositServiceTitle}» — فاکتور ${invoiceLabel}`.trim(),
            createdById: ctx.clinicUserId,
          },
        });
      }

      if (shouldCreditCashbackNow) {
        await tx.client.update({
          where: { id: client.id },
          data: { walletBalance: { increment: cashbackCalc.totalCashback } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId: client.id,
            type: "CASHBACK",
            source: "CASHBACK",
            amount: cashbackCalc.totalCashback,
            invoiceId: invoice.id,
            cashbackRuleId: cashbackCalc.matchedRuleId,
            paymentMethod: "CASHBACK",
            description: `پاداش کش‌بک${cashbackCalc.matchedRuleTitle ? ` (${cashbackCalc.matchedRuleTitle})` : ""} بابت تسویه کامل فاکتور ${invoiceLabel}`.trim(),
            createdById: ctx.clinicUserId,
          },
        });
      }

      if (calc.remaining > 0 && input.remainingMode === "INSTALLMENT") {
        await tx.invoiceInstallment.createMany({
          data: input.installments.map((ins, idx) => ({
            invoiceId: invoice.id,
            installmentNumber: idx + 1,
            amount: Math.round(ins.amount),
            dueDate: new Date(ins.dueDate),
            isCheck: ins.isCheck,
            checkNumber: ins.checkNumber?.trim() || null,
            status: "PENDING",
          })),
        });
      }

      const serviceTitles = input.services
        .map((s) => {
          const svcTitle = serviceTitleMap.get(s.serviceId) || "خدمت";
          const subTitle = subServiceTitleMap.get(s.subServiceId);
          return subTitle ? `${svcTitle} (${subTitle})` : svcTitle;
        })
        .filter(Boolean);

      const nextWalletBalance =
        effectiveWalletBalance -
        calc.walletUsedTotal +
        calc.depositAmount +
        (shouldCreditCashbackNow ? cashbackCalc.totalCashback : 0);

      return {
        invoice,
        userId: client.userId,
        clientName: client.fullName || "مراجع",
        serviceTitles,
        servicesBasePriceSum,
        paidSum: calc.paidSum,
        walletUsedTotal: calc.walletUsedTotal,
        walletBalance: nextWalletBalance,
      };
    });

    try {
      const clinicInfo = await prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { name: true },
      });
      const clinicName = clinicInfo?.name || "کلینیک";
      const serviceTitleText =
        saved.serviceTitles.join("، ") ||
        input.depositServiceTitle?.trim() ||
        "خدمت کلینیک";
      const serviceBasePriceText =
        saved.servicesBasePriceSum.toLocaleString("fa-IR");
      const serviceTotalText = saved.invoice.subTotalAmount.toLocaleString("fa-IR");
      const paidAmountText = saved.paidSum.toLocaleString("fa-IR");
      const remainingAmountText = Math.max(
        0,
        saved.invoice.totalAmount - saved.paidSum
      ).toLocaleString("fa-IR");

      const serviceVars: Record<string, string | number> = {
        clientName: saved.clientName,
        clinicName,
        serviceTitle: serviceTitleText,
        servicesBasePrice: serviceBasePriceText,
        serviceAmount: serviceTotalText,
        servicePrice: serviceTotalText,
        price: serviceTotalText,
        totalAmount: serviceTotalText,
        paidAmount: paidAmountText,
        paidPrice: paidAmountText,
        amount: paidAmountText,
        remainingAmount: remainingAmountText,
        invoiceNumber: saved.invoice.invoiceNumber ?? "",
      };

      if (!input.invoiceId && saved.serviceTitles.length > 0) {
        await dispatchClientNotification({
          userId: saved.userId,
          clinicId: ctx.clinicId,
          clientId: input.clientId,
          type: "GENERAL",
          templateCategoryKey: "SERVICE_REGISTERED",
          templateVariables: serviceVars,
          title: "ثبت خدمت جدید",
          body: `${saved.clientName} عزیز، خدمت ${serviceTitleText} به مبلغ اصلی ${serviceTotalText} تومان ثبت شد (پرداخت‌شده: ${paidAmountText} تومان).`,
          url: `/dashboard/clinics/${ctx.clinicId}?tab=services`,
        });
      }

      if (saved.paidSum > 0) {
        await dispatchClientNotification({
          userId: saved.userId,
          clinicId: ctx.clinicId,
          clientId: input.clientId,
          type: "GENERAL",
          templateCategoryKey: "PAYMENT",
          templateVariables: {
            clientName: saved.clientName,
            clinicName,
            amount: paidAmountText,
            paidAmount: paidAmountText,
            remainingAmount: remainingAmountText,
            invoiceNumber: saved.invoice.invoiceNumber ?? "",
          },
          title: "ثبت پرداخت",
          body: `${saved.clientName} عزیز، پرداخت به مبلغ ${paidAmountText} تومان در ${clinicName} با موفقیت ثبت شد.`,
          url: `/dashboard/clinics/${ctx.clinicId}?tab=invoices`,
        });
      }

      if (saved.walletUsedTotal > 0) {
        await dispatchClientNotification({
          userId: saved.userId,
          clinicId: ctx.clinicId,
          clientId: input.clientId,
          type: "WALLET",
          eventKey: "walletTransactions",
          templateCategoryKey: "WALLET_DECREASED",
          templateVariables: {
            clientName: saved.clientName,
            clinicName,
            serviceTitle: serviceTitleText,
            amount: saved.walletUsedTotal.toLocaleString("fa-IR"),
            balance: saved.walletBalance.toLocaleString("fa-IR"),
            invoiceNumber: saved.invoice.invoiceNumber ?? "",
          },
          title: "کسر از کیف پول",
          body: `${saved.clientName} عزیز، مبلغ ${saved.walletUsedTotal.toLocaleString("fa-IR")} تومان بابت ${serviceTitleText} از کیف پول شما کسر شد.`,
          url: `/dashboard/clinics/${ctx.clinicId}?tab=wallet`,
        });
      }
    } catch (notifyErr) {
      console.error("saveMultiServiceInvoiceAction notification error:", notifyErr);
    }

    revalidatePath("/clinic-dashboard/clients");
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/wallet`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/financial-records`);
    revalidatePath("/clinic-dashboard/inventory/products");
    revalidatePath("/clinic-dashboard/discounts");

    return {
      success: true,
      invoiceId: saved.invoice.id,
      invoiceNumber: saved.invoice.invoiceNumber,
      cashbackCredited: saved.invoice.cashbackCredited,
      cashbackAmount: saved.invoice.cashbackAmount,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ثبت فاکتور.",
    };
  }
}

export async function deleteFullInvoiceAction(
  clientId: string,
  invoiceId: string
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "services.delete")) {
    return { success: false, error: "شما مجوز حذف سرویس و فاکتور را ندارید." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: {
          id: invoiceId,
          clientId,
          clinicId: ctx.clinicId,
        },
        include: {
          providedServices: { include: { usedConsumables: true } },
          payments: true,
          discountRedemptions: true,
        },
      });

      if (!invoice) throw new Error("فاکتور مورد نظر یافت نشد.");

      for (const srv of invoice.providedServices) {
        await restoreConsumablesToInventory(tx, srv.usedConsumables);
      }

      if (invoice.discountRedemptions.length > 0) {
        for (const red of invoice.discountRedemptions) {
          await tx.discountCode.updateMany({
            where: { id: red.discountCodeId, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }
      }

      const walletPaid = invoice.payments
        .filter((p) => p.paymentMethod === "WALLET")
        .reduce((sum, p) => sum + p.amount, 0);

      if (walletPaid > 0) {
        await tx.client.update({
          where: { id: clientId },
          data: { walletBalance: { increment: walletPaid } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId,
            type: "REFUND",
            source: "INVOICE_PAYMENT",
            amount: walletPaid,
            paymentMethod: "WALLET_REFUND",
            description: `بازگشت وجه پرداختی بابت حذف فاکتور #${invoice.invoiceNumber ?? ""}`,
            createdById: ctx.clinicUserId,
          },
        });
      }

      const depositToRevert = invoice.depositAmount || 0;
      if (depositToRevert > 0) {
        await tx.client.update({
          where: { id: clientId },
          data: { walletBalance: { decrement: depositToRevert } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId,
            type: "WITHDRAW",
            source: "DEPOSIT",
            amount: depositToRevert,
            paymentMethod: "INVOICE_CANCEL",
            description: `کسر بیعانه بابت حذف فاکتور #${invoice.invoiceNumber ?? ""}`,
            createdById: ctx.clinicUserId,
          },
        });
      }

      if (invoice.cashbackCredited && invoice.cashbackAmount > 0) {
        await tx.client.update({
          where: { id: clientId },
          data: { walletBalance: { decrement: invoice.cashbackAmount } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId,
            type: "CASHBACK_REVERSAL",
            source: "CASHBACK_REVERSAL",
            amount: invoice.cashbackAmount,
            paymentMethod: "CASHBACK",
            description: `کسر کش‌بک بابت حذف فاکتور #${invoice.invoiceNumber ?? ""}`,
            createdById: ctx.clinicUserId,
          },
        });
      }

      await tx.invoice.delete({
        where: { id: invoice.id },
      });
    });

    revalidatePath("/clinic-dashboard/clients");
    revalidatePath(`/clinic-dashboard/clients/${clientId}`);
    revalidatePath(`/clinic-dashboard/clients/${clientId}/wallet`);
    revalidatePath(`/clinic-dashboard/clients/${clientId}/financial-records`);
    revalidatePath("/clinic-dashboard/inventory/products");
    revalidatePath("/clinic-dashboard/discounts");

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف فاکتور.",
    };
  }
}

export async function createWalletTransactionAction(input: {
  clientId: string;
  type: "DEPOSIT" | "REFUND";
  amount: number;
  paymentMethod: string;
  terminalId?: string | null;
  description: string;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "finance.accounting")) {
    return { success: false, error: "شما مجوز ثبت تراکنش مالی ندارید." };
  }

  const amount = Math.round(input.amount);
  if (amount <= 0) {
    return { success: false, error: "مبلغ تراکنش باید بزرگتر از صفر باشد." };
  }

  try {
    const walletResult = await prisma.$transaction(async (tx) => {
      const client = await tx.client.findFirst({
        where: { id: input.clientId, clinicId: ctx.clinicId },
      });
      if (!client) throw new Error("پرونده مراجع یافت نشد.");

      if (input.type === "REFUND" && client.walletBalance < amount) {
        throw new Error("موجودی کیف پول برای استرداد کافی نیست.");
      }

      const nextBalance =
        input.type === "DEPOSIT"
          ? client.walletBalance + amount
          : client.walletBalance - amount;

      await tx.client.update({
        where: { id: client.id },
        data: {
          walletBalance: nextBalance,
        },
      });

      await tx.walletTransaction.create({
        data: {
          clientId: client.id,
          type: input.type,
          source: "MANUAL",
          amount,
          paymentMethod: input.paymentMethod,
          terminalId: input.terminalId || null,
          description: input.description.trim(),
          createdById: ctx.clinicUserId,
        },
      });

      return {
        userId: client.userId,
        clientName: client.fullName || "مراجع",
        balance: nextBalance,
      };
    });

    try {
      const clinicInfo = await prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { name: true },
      });
      const clinicName = clinicInfo?.name || "کلینیک";
      const isDeposit = input.type === "DEPOSIT";

      await dispatchClientNotification({
        userId: walletResult.userId,
        clinicId: ctx.clinicId,
        clientId: input.clientId,
        type: "WALLET",
        eventKey: "walletTransactions",
        templateCategoryKey: isDeposit ? "WALLET_INCREASED" : "WALLET_DECREASED",
        templateVariables: {
          clientName: walletResult.clientName,
          clinicName,
          amount: amount.toLocaleString("fa-IR"),
          balance: walletResult.balance.toLocaleString("fa-IR"),
        },
        title: isDeposit ? "افزایش موجودی کیف پول" : "کسر از کیف پول",
        body: isDeposit
          ? `${walletResult.clientName} عزیز، کیف پول شما به مبلغ ${amount.toLocaleString("fa-IR")} تومان شارژ شد.`
          : `${walletResult.clientName} عزیز، مبلغ ${amount.toLocaleString("fa-IR")} تومان از کیف پول شما کسر شد.`,
        url: `/dashboard/clinics/${ctx.clinicId}?tab=wallet`,
      });
    } catch (notifyErr) {
      console.error("createWalletTransactionAction notification error:", notifyErr);
    }

    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/wallet`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "خطا در ثبت تراکنش کیف پول.";
    return { success: false, error: message };
  }
}

export async function settleInvoiceOrInstallmentAction(input: {
  clientId: string;
  invoiceId: string;
  installmentId?: string | null;
  amount: number;
  paymentMethod: "POS" | "CASH" | "CARD_TO_CARD" | "WALLET" | "CREDIT";
  terminalId?: string | null;
  creditProvider?: string | null;
  trackingCode?: string | null;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "finance.accounting")) {
    return { success: false, error: "شما مجوز ثبت پرداختی مالی ندارید." };
  }

  const amount = Math.round(input.amount);
  if (amount <= 0) {
    return { success: false, error: "مبلغ پرداختی باید بزرگتر از صفر باشد." };
  }

  try {
    const paymentResult = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: {
          id: input.invoiceId,
          clientId: input.clientId,
          clinicId: ctx.clinicId,
        },
        include: { client: true },
      });

      if (!invoice) throw new Error("فاکتور مورد نظر یافت نشد.");

      const currentRemaining = Math.max(0, invoice.totalAmount - invoice.paidAmount);
      if (amount > currentRemaining) {
        throw new Error("مبلغ پرداختی از مانده بدهی فاکتور بیشتر است.");
      }

      if (input.paymentMethod === "WALLET") {
        if (invoice.client.walletBalance < amount) {
          throw new Error("موجودی کیف پول مراجع کافی نیست.");
        }
        await tx.client.update({
          where: { id: invoice.clientId },
          data: { walletBalance: { decrement: amount } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId: invoice.clientId,
            type: "WITHDRAW",
            source: "INVOICE_PAYMENT",
            invoiceId: invoice.id,
            amount,
            paymentMethod: "INVOICE_PAYMENT",
            description: `تسویه بدهی/قسط فاکتور #${invoice.invoiceNumber}`,
            createdById: ctx.clinicUserId,
          },
        });
      }

      await tx.payment.create({
        data: {
          invoiceId: invoice.id,
          amount,
          paymentMethod: input.paymentMethod,
          terminalId: input.paymentMethod === "POS" ? input.terminalId || null : null,
          creditProvider:
            input.paymentMethod === "CREDIT"
              ? input.creditProvider?.trim() || null
              : null,
          trackingCode: input.trackingCode?.trim() || null,
          status: "COMPLETED",
        },
      });

      if (input.installmentId) {
        await tx.invoiceInstallment.update({
          where: { id: input.installmentId },
          data: {
            status: "PAID",
            paidAt: new Date(),
          },
        });
      }

      const newPaidAmount = invoice.paidAmount + amount;
      const newStatus =
        newPaidAmount >= invoice.totalAmount
          ? "PAID"
          : invoice.status === "INSTALLMENT"
          ? "INSTALLMENT"
          : "PARTIAL";

      const shouldCreditCashbackNow =
        newStatus === "PAID" &&
        !invoice.cashbackCredited &&
        invoice.cashbackAmount > 0;

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          status: newStatus,
          ...(shouldCreditCashbackNow ? { cashbackCredited: true } : {}),
        },
      });

      if (shouldCreditCashbackNow) {
        await tx.client.update({
          where: { id: invoice.clientId },
          data: { walletBalance: { increment: invoice.cashbackAmount } },
        });
        await tx.walletTransaction.create({
          data: {
            clientId: invoice.clientId,
            type: "CASHBACK",
            source: "CASHBACK",
            invoiceId: invoice.id,
            amount: invoice.cashbackAmount,
            paymentMethod: "CASHBACK",
            description: `پاداش کش‌بک بابت تسویه کامل فاکتور #${invoice.invoiceNumber ?? ""}`,
            createdById: ctx.clinicUserId,
          },
        });
      }

      return {
        userId: invoice.client.userId,
        clientName: invoice.client.fullName || "مراجع",
        invoiceNumber: invoice.invoiceNumber,
      };
    });

    try {
      const clinicInfo = await prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { name: true },
      });
      const clinicName = clinicInfo?.name || "کلینیک";

      await dispatchClientNotification({
        userId: paymentResult.userId,
        clinicId: ctx.clinicId,
        clientId: input.clientId,
        type: "GENERAL",
        templateCategoryKey: "PAYMENT",
        templateVariables: {
          clientName: paymentResult.clientName,
          clinicName,
          amount: amount.toLocaleString("fa-IR"),
          invoiceNumber: paymentResult.invoiceNumber ?? "",
        },
        title: "ثبت پرداخت",
        body: `${paymentResult.clientName} عزیز، پرداخت به مبلغ ${amount.toLocaleString("fa-IR")} تومان در ${clinicName} با موفقیت ثبت شد.`,
        url: `/dashboard/clinics/${ctx.clinicId}?tab=invoices`,
      });
    } catch (notifyErr) {
      console.error("settleInvoiceOrInstallmentAction notification error:", notifyErr);
    }

    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/financial-records`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/wallet`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "خطا در ثبت پرداخت.";
    return { success: false, error: message };
  }
}

export interface UpdateClientAdditionalInfoInput {
  clientId: string;
  fullName: string;
  phone?: string;
  nationalId?: string;
  gender?: string;
  birthDate?: string | null;
  tag?: string | null;
  additionalInfo: {
    fatherName?: string;
    secondaryPhone?: string;
    maritalStatus?: string;
    marriageDate?: string | null;
    educationLevel?: string;
    fieldOfStudy?: string;
    insurance?: string;
    occupation?: string;
    postalCode?: string;
    address?: string;
  };
}

export async function updateClientAdditionalInfoAction(
  input: UpdateClientAdditionalInfoInput
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.edit")) {
    return { success: false, error: "شما مجوز ویرایش پرونده ندارید." };
  }

  const fullName = input.fullName?.trim();
  if (!fullName) {
    return { success: false, error: "نام و نام خانوادگی الزامی است." };
  }

  try {
    const client = await prisma.client.findFirst({
      where: { id: input.clientId, clinicId: ctx.clinicId },
      include: { user: true },
    });

    if (!client) {
      return { success: false, error: "پرونده مراجع یافت نشد." };
    }

    const rawPhone = normalizePersianDigits(input.phone || "").trim();
    const rawNationalId = normalizePersianDigits(input.nationalId || "").trim();

    let updatedPhone = client.user.phone;
    if (rawPhone) {
      if (!isValidIranPhone(rawPhone)) {
        return { success: false, error: "شماره موبایل واردشده معتبر نیست." };
      }
      updatedPhone = normalizeIranPhone(rawPhone);
    }

    if (rawNationalId && rawNationalId.length !== 10) {
      return { success: false, error: "کد ملی باید ۱۰ رقم باشد." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: client.userId },
        data: {
          fullName: client.user.fullName || fullName,
          phone: updatedPhone,
          nationalId: rawNationalId || null,
        },
      });

      await tx.client.update({
        where: { id: client.id },
        data: {
          fullName,
          gender: input.gender || null,
          birthDate: input.birthDate ? new Date(input.birthDate) : null,
          tag: input.tag === "NONE" ? null : input.tag || null,
          additionalInfo: input.additionalInfo,
        },
      });
    });

    revalidatePath("/clinic-dashboard/clients");
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/additional-info`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/detail`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "خطا در ذخیره اطلاعات تکمیلی.";
    return { success: false, error: message };
  }
}

export interface UpdateClientMedicalRecordInput {
  clientId: string;
  medicalRecord: {
    conditions: string[];
    surgeryCount?: string;
    allergies?: string;
    cosmeticHistory?: string;
    specialDisease?: string;
    medications?: string;
    heightCm?: string;
    weightKg?: string;
    weightGainLastYear?: string;
    weightLossLastYear?: string;
    notes?: string;
  };
}

export async function updateClientMedicalRecordAction(
  input: UpdateClientMedicalRecordInput
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.edit")) {
    return { success: false, error: "شما مجوز ویرایش پرونده پزشکی ندارید." };
  }

  const updated = await prisma.client.updateMany({
    where: { id: input.clientId, clinicId: ctx.clinicId },
    data: {
      medicalRecord: input.medicalRecord,
    },
  });

  if (updated.count === 0) {
    return { success: false, error: "پرونده مراجع یافت نشد." };
  }

  revalidatePath(`/clinic-dashboard/clients/${input.clientId}/medical-file`);
  revalidatePath(`/clinic-dashboard/clients/${input.clientId}/detail`);
  return { success: true };
}

export async function addClientAttachmentAction(input: {
  clientId: string;
  title: string;
  fileUrl: string;
  fileType?: string;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.edit")) {
    return { success: false, error: "شما مجوز افزودن ضمیمه ندارید." };
  }

  if (!input.title.trim() || !input.fileUrl.trim()) {
    return { success: false, error: "عنوان و فایل ضمیمه الزامی است." };
  }

  const client = await prisma.client.findFirst({
    where: { id: input.clientId, clinicId: ctx.clinicId },
  });
  if (!client) return { success: false, error: "پرونده مراجع یافت نشد." };

  await prisma.clientAttachment.create({
    data: {
      clientId: client.id,
      title: input.title.trim(),
      fileUrl: input.fileUrl.trim(),
      fileType: input.fileType || "OTHER",
      uploadedById: ctx.clinicUserId,
    },
  });

  revalidatePath(`/clinic-dashboard/clients/${input.clientId}/attachments`);
  return { success: true };
}

export async function deleteClientAttachmentAction(
  clientId: string,
  attachmentId: string
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.edit")) {
    return { success: false, error: "شما مجوز حذف ضمیمه ندارید." };
  }

  await prisma.clientAttachment.deleteMany({
    where: {
      id: attachmentId,
      client: { id: clientId, clinicId: ctx.clinicId },
    },
  });

  revalidatePath(`/clinic-dashboard/clients/${clientId}/attachments`);
  return { success: true };
}

export async function sendClientQuickSmsAction(input: {
  clientId: string;
  title?: string;
  messageBody: string;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "other.messages")) {
    return { success: false, error: "شما مجوز ارسال پیامک ندارید." };
  }

  const body = input.messageBody?.trim();
  if (!body) {
    return { success: false, error: "متن پیامک نمی‌تواند خالی باشد." };
  }

  const client = await prisma.client.findFirst({
    where: { id: input.clientId, clinicId: ctx.clinicId },
    include: {
      user: { select: { phone: true } },
      clinic: { select: { smsBalance: true } },
    },
  });

  if (!client) return { success: false, error: "پرونده مراجع یافت نشد." };
  if (client.user.phone.startsWith("NO_PHONE_")) {
    return { success: false, error: "برای این مراجع شماره موبایل ثبت نشده است." };
  }

  const partsCount = Math.max(1, Math.ceil(body.length / 70));
  if (client.clinic.smsBalance < partsCount) {
    return { success: false, error: "شارژ پنل پیامک کلینیک کافی نیست." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.clinic.update({
      where: { id: ctx.clinicId },
      data: { smsBalance: { decrement: partsCount } },
    });

    await tx.smsLog.create({
      data: {
        clinicId: ctx.clinicId,
        clientId: client.id,
        mobileNumber: client.user.phone,
        title: input.title?.trim() || "پیامک فوری",
        messageBody: body,
        partsCount,
        type: "MANUAL",
        status: "SENT",
      },
    });
  });

  revalidatePath(`/clinic-dashboard/clients/${input.clientId}/messages`);
  return { success: true };
}

export interface QuickUpdateClientInput {
  clientId: string;
  fullName: string;
  nickname?: string | null;
  fileNumber?: number | null;
  phone?: string;
  noPhone?: boolean;
  nationalId?: string;
  gender?: "FEMALE" | "MALE";
}

export async function quickUpdateClientAction(input: QuickUpdateClientInput) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.edit")) {
    return { success: false, error: "شما مجوز ویرایش پرونده ندارید." };
  }

  const fullName = input.fullName?.trim();
  if (!fullName) {
    return { success: false, error: "نام و نام خانوادگی الزامی است." };
  }

  const cleanNickname = input.nickname?.trim() || null;

  try {
    const client = await prisma.client.findFirst({
      where: { id: input.clientId, clinicId: ctx.clinicId },
      include: { user: true },
    });

    if (!client) {
      return { success: false, error: "پرونده مورد نظر یافت نشد." };
    }

    if (input.fileNumber && input.fileNumber !== client.fileNumber) {
      const duplicateFile = await prisma.client.findFirst({
        where: {
          clinicId: ctx.clinicId,
          fileNumber: input.fileNumber,
          id: { not: client.id },
        },
      });
      if (duplicateFile) {
        return {
          success: false,
          error: `شماره پرونده ${input.fileNumber} قبلاً برای مراجع دیگری ثبت شده است.`,
        };
      }
    }

    let updatedPhone = client.user.phone;
    if (input.noPhone) {
      if (!client.user.phone.startsWith("NO_PHONE_")) {
        updatedPhone = `NO_PHONE_${ctx.clinicId.slice(0, 6)}_${Date.now()}`;
      }
    } else if (input.phone?.trim()) {
      const rawPhone = normalizePersianDigits(input.phone).trim();
      if (!isValidIranPhone(rawPhone)) {
        return { success: false, error: "شماره موبایل واردشده معتبر نیست." };
      }
      const normalized = normalizeIranPhone(rawPhone);
      if (normalized !== client.user.phone) {
        const phoneInUse = await prisma.user.findUnique({
          where: { phone: normalized },
        });
        if (phoneInUse && phoneInUse.id !== client.userId) {
          return {
            success: false,
            error: "این شماره موبایل قبلاً در سیستم ثبت شده است.",
          };
        }
        updatedPhone = normalized;
      }
    }

    const cleanNationalId =
      normalizePersianDigits(input.nationalId || "").trim() || null;

    if (cleanNationalId && cleanNationalId.length !== 10) {
      return { success: false, error: "کد ملی باید ۱۰ رقم باشد." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: client.userId },
        data: {
          fullName: client.user.fullName || fullName,
          phone: updatedPhone,
          nationalId: cleanNationalId,
        },
      });

      await tx.client.update({
        where: { id: client.id },
        data: {
          fullName,
          fileNumber: input.fileNumber ?? client.fileNumber,
          nickname: cleanNickname,
          gender: input.gender || client.gender,
        },
      });
    });

    revalidatePath("/clinic-dashboard/clients");
    revalidatePath(`/clinic-dashboard/clients/${client.id}`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "خطا در ویرایش پرونده.";
    return { success: false, error: message };
  }
}

export async function deleteClientAction(clientId: string) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "patients.delete")) {
    return { success: false, error: "شما مجوز حذف پرونده را ندارید." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const client = await tx.client.findFirst({
        where: { id: clientId, clinicId: ctx.clinicId },
        include: {
          providedServices: {
            include: { usedConsumables: true },
          },
        },
      });

      if (!client) {
        throw new Error("پرونده مورد نظر یافت نشد.");
      }

      for (const srv of client.providedServices) {
        await restoreConsumablesToInventory(tx, srv.usedConsumables);
      }

      await tx.invoice.deleteMany({
        where: { clientId: client.id, clinicId: ctx.clinicId },
      });

      await tx.providedService.deleteMany({
        where: { clientId: client.id },
      });

      await tx.client.delete({
        where: { id: client.id },
      });
    });

    revalidatePath("/clinic-dashboard/clients");
    revalidatePath("/clinic-dashboard/inventory/products");
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "خطا در حذف پرونده مراجع.";
    return { success: false, error: message };
  }
}

function isWalletTxIncoming(type: string) {
  return type === "DEPOSIT" || type === "CASHBACK" || type === "CREDIT";
}

function isWalletTxLinked(tx: {
  invoiceId: string | null;
  source: string;
  type: string;
}) {
  return (
    Boolean(tx.invoiceId) ||
    tx.source === "CASHBACK" ||
    tx.source === "CASHBACK_REVERSAL" ||
    tx.source === "DEPOSIT" ||
    tx.source === "INVOICE_PAYMENT" ||
    tx.type === "CASHBACK" ||
    tx.type === "CASHBACK_REVERSAL"
  );
}

export async function updateWalletTransactionAction(input: {
  clientId: string;
  transactionId: string;
  amount: number;
  description?: string;
  forceConfirm?: boolean;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "finance.accounting")) {
    return { success: false, error: "شما مجوز ویرایش تراکنش مالی ندارید." };
  }

  const newAmount = Math.round(input.amount);
  if (newAmount <= 0) {
    return { success: false, error: "مبلغ تراکنش باید بزرگتر از صفر باشد." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const client = await tx.client.findFirst({
        where: { id: input.clientId, clinicId: ctx.clinicId },
      });
      if (!client) throw new Error("پرونده مراجع یافت نشد.");

      const existing = await tx.walletTransaction.findFirst({
        where: { id: input.transactionId, clientId: client.id },
      });
      if (!existing) throw new Error("تراکنش مورد نظر یافت نشد.");

      const linked = isWalletTxLinked(existing);
      if (linked && !input.forceConfirm) {
        throw new Error("REQUIRES_CONFIRMATION");
      }

      const diff = newAmount - existing.amount;
      const incoming = isWalletTxIncoming(existing.type);
      const balanceDelta = incoming ? diff : -diff;

      if (client.walletBalance + balanceDelta < 0) {
        throw new Error("موجودی کیف پول نمی‌تواند منفی شود.");
      }

      await tx.client.update({
        where: { id: client.id },
        data: { walletBalance: { increment: balanceDelta } },
      });

      await tx.walletTransaction.update({
        where: { id: existing.id },
        data: {
          amount: newAmount,
          description: input.description?.trim() || existing.description,
        },
      });

      if (existing.invoiceId) {
        const invoice = await tx.invoice.findFirst({
          where: { id: existing.invoiceId, clinicId: ctx.clinicId },
          include: { payments: true },
        });
        if (invoice) {
          if (existing.type === "CASHBACK" || existing.source === "CASHBACK") {
            await tx.invoice.update({
              where: { id: invoice.id },
              data: {
                cashbackAmount: newAmount,
                cashbackCredited: newAmount > 0,
              },
            });
          } else if (existing.source === "DEPOSIT" || existing.paymentMethod === "DEPOSIT") {
            const nextDeposit = Math.max(0, invoice.depositAmount + diff);
            const nextTotal = Math.max(0, invoice.totalAmount + diff);
            const nextStatus =
              invoice.paidAmount >= nextTotal
                ? "PAID"
                : invoice.paidAmount > 0
                ? "PARTIAL"
                : "UNPAID";
            await tx.invoice.update({
              where: { id: invoice.id },
              data: {
                depositAmount: nextDeposit,
                totalAmount: nextTotal,
                status: nextStatus,
              },
            });
          } else if (
            existing.source === "INVOICE_PAYMENT" ||
            existing.paymentMethod === "INVOICE_PAYMENT"
          ) {
            const walletPay = invoice.payments.find((p) => p.paymentMethod === "WALLET");
            if (walletPay) {
              await tx.payment.update({
                where: { id: walletPay.id },
                data: { amount: Math.max(0, walletPay.amount + diff) },
              });
            }
            const nextPaid = Math.max(0, invoice.paidAmount + diff);
            const nextStatus =
              nextPaid >= invoice.totalAmount
                ? "PAID"
                : nextPaid > 0
                ? "PARTIAL"
                : "UNPAID";
            await tx.invoice.update({
              where: { id: invoice.id },
              data: { paidAmount: nextPaid, status: nextStatus },
            });
          }
        }
      }
    });

    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/wallet`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/financial-records`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}`);
    return { success: true };
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "REQUIRES_CONFIRMATION") {
      return {
        success: false,
        requiresConfirmation: true,
        error:
          "این تراکنش متصل به فاکتور یا کش‌بک است. برای ویرایش و اصلاح فاکتور تاییدیه قطعی لازم است.",
      };
    }
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ویرایش تراکنش کیف پول.",
    };
  }
}

export async function deleteWalletTransactionAction(input: {
  clientId: string;
  transactionId: string;
  forceConfirm?: boolean;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };

  if (!hasPermission(ctx.clinicUser, "finance.accounting")) {
    return { success: false, error: "شما مجوز حذف تراکنش مالی ندارید." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const client = await tx.client.findFirst({
        where: { id: input.clientId, clinicId: ctx.clinicId },
      });
      if (!client) throw new Error("پرونده مراجع یافت نشد.");

      const existing = await tx.walletTransaction.findFirst({
        where: { id: input.transactionId, clientId: client.id },
      });
      if (!existing) throw new Error("تراکنش مورد نظر یافت نشد.");

      const linked = isWalletTxLinked(existing);
      if (linked && !input.forceConfirm) {
        throw new Error("REQUIRES_CONFIRMATION");
      }

      const incoming = isWalletTxIncoming(existing.type);
      const balanceDelta = incoming ? -existing.amount : existing.amount;

      if (client.walletBalance + balanceDelta < 0) {
        throw new Error("با حذف این تراکنش، موجودی کیف پول منفی می‌شود.");
      }

      await tx.client.update({
        where: { id: client.id },
        data: { walletBalance: { increment: balanceDelta } },
      });

      if (existing.invoiceId) {
        const invoice = await tx.invoice.findFirst({
          where: { id: existing.invoiceId, clinicId: ctx.clinicId },
          include: { payments: true },
        });
        if (invoice) {
          if (existing.type === "CASHBACK" || existing.source === "CASHBACK") {
            await tx.invoice.update({
              where: { id: invoice.id },
              data: { cashbackAmount: 0, cashbackCredited: false },
            });
          } else if (existing.source === "DEPOSIT" || existing.paymentMethod === "DEPOSIT") {
            const nextDeposit = Math.max(0, invoice.depositAmount - existing.amount);
            const nextTotal = Math.max(0, invoice.totalAmount - existing.amount);
            const nextStatus =
              invoice.paidAmount >= nextTotal
                ? "PAID"
                : invoice.paidAmount > 0
                ? "PARTIAL"
                : "UNPAID";
            await tx.invoice.update({
              where: { id: invoice.id },
              data: {
                depositAmount: nextDeposit,
                totalAmount: nextTotal,
                status: nextStatus,
              },
            });
          } else if (
            existing.source === "INVOICE_PAYMENT" ||
            existing.paymentMethod === "INVOICE_PAYMENT"
          ) {
            const walletPay = invoice.payments.find((p) => p.paymentMethod === "WALLET");
            if (walletPay) {
              await tx.payment.delete({ where: { id: walletPay.id } });
            }
            const nextPaid = Math.max(0, invoice.paidAmount - existing.amount);
            const nextStatus =
              nextPaid >= invoice.totalAmount
                ? "PAID"
                : nextPaid > 0
                ? "PARTIAL"
                : "UNPAID";
            await tx.invoice.update({
              where: { id: invoice.id },
              data: { paidAmount: nextPaid, status: nextStatus },
            });
          }
        }
      }

      await tx.walletTransaction.delete({ where: { id: existing.id } });
    });

    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/wallet`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}/financial-records`);
    revalidatePath(`/clinic-dashboard/clients/${input.clientId}`);
    return { success: true };
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "REQUIRES_CONFIRMATION") {
      return {
        success: false,
        requiresConfirmation: true,
        error:
          "این تراکنش متصل به فاکتور یا کش‌بک است. برای حذف و اصلاح فاکتور تاییدیه قطعی لازم است.",
      };
    }
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف تراکنش کیف پول.",
    };
  }
}
