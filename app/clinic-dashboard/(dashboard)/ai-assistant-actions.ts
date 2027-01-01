"use server";

import { revalidatePath } from "next/cache";
import {
  AiModelKind,
  AppointmentBookingSource,
  AppointmentStatus,
  ServiceTimingMode,
} from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { getClinicWalletBalance } from "@/lib/domain/billing/clinic-wallet";
import { invalidateClinicSttHintsCache } from "@/lib/ai/stt-hints-cache";
import {
  createClientAction,
  saveMultiServiceInvoiceAction,
} from "@/app/clinic-dashboard/(dashboard)/clients/actions";
import {
  upsertClinicProductAction,
  stockInBatchAction,
  stockOutProductAction,
} from "@/app/clinic-dashboard/(dashboard)/inventory/actions";
import {
  upsertAppointmentAction,
  updateAppointmentStatusAction,
  type UpsertAppointmentResult,
} from "@/app/clinic-dashboard/(dashboard)/calendar/actions";
import type {
  DraftPaymentItem,
  DraftServiceLineItem,
} from "@/lib/ai/clinic-tools";
import type { DraftServiceCatalogPayload } from "@/lib/ai/service-catalog-tools";
import type { DraftCreateAppointmentPayload } from "@/lib/ai/appointment-tools";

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
 * دریافت مانده لحظه‌ای کیف پول واحد کلینیک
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
  const res = await upsertClinicProductAction({
    id: input.id,
    name: input.name,
    code: input.code,
    unit: input.unit,
    packageUnit: input.packageUnit,
    unitsPerPackage: input.unitsPerPackage,
    alertThreshold: input.alertThreshold,
  });
  if (res.success) {
    const ctx = await getCurrentClinicContext();
    if (ctx) invalidateClinicSttHintsCache(ctx.clinicId);
  }
  return res;
}

/**
 * اتصال مستقیم به هسته رسمی ورود کالا به انبار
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
 * اتصال مستقیم به هسته رسمی خروج دستی کالا از انبار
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

/**
 * تعریف یا ویرایش اتمیک خدمت اصلی و زیرسرویس‌های مطب
 */
export async function confirmAiUpsertServiceCatalog(
  input: DraftServiceCatalogPayload
): Promise<
  | {
      success: true;
      serviceId: string;
      serviceTitle: string;
      subServicesCount: number;
    }
  | { success: false; error: string }
> {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "دسترسی غیرمجاز" };

  const hasEditOp =
    input.mode === "UPDATE_SERVICE" ||
    input.subServices.some((s) => Boolean(s.id));
  const hasCreateOp =
    input.mode === "CREATE_SERVICE" ||
    input.subServices.some((s) => !s.id);

  if (hasCreateOp && !hasPermission(ctx.clinicUser, "services.create")) {
    return {
      success: false,
      error: "شما مجوز تعریف خدمت یا زیرسرویس جدید را ندارید.",
    };
  }
  if (hasEditOp && !hasPermission(ctx.clinicUser, "services.edit")) {
    return {
      success: false,
      error: "شما مجوز ویرایش خدمت یا زیرسرویس را ندارید.",
    };
  }

  const cleanServiceTitle = input.serviceTitle.trim();
  if (!cleanServiceTitle) {
    return { success: false, error: "عنوان خدمت اصلی الزامی است." };
  }

  const cleanSubs = input.subServices
    .map((s) => ({
      ...s,
      title: s.title.trim(),
      price: Math.round(Number(s.price) || 0),
    }))
    .filter((s) => s.title !== "");

  for (const s of cleanSubs) {
    if (s.price <= 0) {
      return {
        success: false,
        error: `لطفاً قیمت معتبر برای زیرسرویس «${s.title}» وارد کنید.`,
      };
    }
  }

  if (input.mode === "UPSERT_SUBSERVICES" && cleanSubs.length === 0) {
    return {
      success: false,
      error: "حداقل یک زیرسرویس معتبر باید مشخص شود.",
    };
  }

  const durationMinutes = Math.min(
    480,
    Math.max(5, Math.floor(Number(input.durationMinutes) || 30))
  );
  const prepBeforeMinutes = Math.min(
    240,
    Math.max(0, Math.floor(Number(input.prepBeforeMinutes) || 0))
  );
  const restAfterMinutes = Math.min(
    180,
    Math.max(0, Math.floor(Number(input.restAfterMinutes) || 0))
  );

  const allRequestedProductIds = Array.from(
    new Set([
      ...input.defaultProducts.map((p) => p.clinicProductId),
      ...cleanSubs.flatMap((s) =>
        s.defaultProducts.map((p) => p.clinicProductId)
      ),
    ])
  ).filter(Boolean);

  const [validProducts, validStaff] = await Promise.all([
    allRequestedProductIds.length > 0
      ? prisma.clinicProduct.findMany({
          where: {
            clinicId: ctx.clinicId,
            id: { in: allRequestedProductIds },
          },
          select: { id: true },
        })
      : Promise.resolve([]),
    input.assignedStaffIds.length > 0
      ? prisma.clinicUser.findMany({
          where: {
            clinicId: ctx.clinicId,
            id: { in: input.assignedStaffIds },
            isActive: true,
            deletedAt: null,
          },
          select: { id: true },
        })
      : Promise.resolve([]),
  ]);

  const validProductIdSet = new Set(validProducts.map((p) => p.id));
  const staffIdSet = new Set(validStaff.map((s) => s.id));
  if (!ctx.clinicUser.isOwner && !ctx.clinicUser.hasAllServicesAccess) {
    staffIdSet.add(ctx.clinicUserId);
  }
  const finalStaffIds = Array.from(staffIdSet);

  const dedupeProducts = (
    list: DraftServiceCatalogPayload["defaultProducts"]
  ) => {
    const map = new Map<string, number>();
    for (const p of list) {
      if (
        p.clinicProductId &&
        validProductIdSet.has(p.clinicProductId) &&
        Number(p.quantity) > 0
      ) {
        map.set(
          p.clinicProductId,
          (map.get(p.clinicProductId) ?? 0) + Number(p.quantity)
        );
      }
    }
    return Array.from(map.entries()).map(([clinicProductId, quantity]) => ({
      clinicProductId,
      quantity,
    }));
  };

  const parentProducts = dedupeProducts(input.defaultProducts);

  try {
    const saved = await prisma.$transaction(async (tx) => {
      let targetServiceId = input.serviceId;

      if (targetServiceId) {
        const existing = await tx.service.findFirst({
          where: {
            id: targetServiceId,
            clinicId: ctx.clinicId,
            ...(!ctx.clinicUser.isOwner && !ctx.clinicUser.hasAllServicesAccess
              ? { assignedStaff: { some: { id: ctx.clinicUserId } } }
              : {}),
          },
          select: { id: true },
        });
        if (!existing) {
          throw new Error("خدمت مورد نظر یافت نشد یا به آن دسترسی ندارید.");
        }

        if (input.updateParentService) {
          await tx.service.update({
            where: { id: targetServiceId },
            data: {
              title: cleanServiceTitle,
              taxEnabled: Boolean(input.taxEnabled),
              durationMinutes,
              prepBeforeMinutes,
              restAfterMinutes,
              requiresPrivacy: Boolean(input.requiresPrivacy),
              assignedStaff: {
                set: finalStaffIds.map((id) => ({ id })),
              },
            },
          });

          await tx.serviceCategoryDefaultProduct.deleteMany({
            where: { serviceId: targetServiceId },
          });

          if (parentProducts.length > 0) {
            await tx.serviceCategoryDefaultProduct.createMany({
              data: parentProducts.map((p) => ({
                serviceId: targetServiceId!,
                clinicProductId: p.clinicProductId,
                quantity: p.quantity,
              })),
            });
          }
        }
      } else {
        const created = await tx.service.create({
          data: {
            clinicId: ctx.clinicId,
            title: cleanServiceTitle,
            taxEnabled: Boolean(input.taxEnabled),
            timingMode: ServiceTimingMode.SINGLE_STAGE,
            durationMinutes,
            prepBeforeMinutes,
            restAfterMinutes,
            requiresPrivacy: Boolean(input.requiresPrivacy),
            assignedStaff:
              finalStaffIds.length > 0
                ? { connect: finalStaffIds.map((id) => ({ id })) }
                : undefined,
            defaultServiceProducts:
              parentProducts.length > 0
                ? {
                    create: parentProducts.map((p) => ({
                      clinicProductId: p.clinicProductId,
                      quantity: p.quantity,
                    })),
                  }
                : undefined,
          },
          select: { id: true },
        });
        targetServiceId = created.id;
      }

      for (const sub of cleanSubs) {
        const subProducts = dedupeProducts(sub.defaultProducts);
        const subTimingData =
          sub.overrideTiming && sub.durationMinutes && sub.durationMinutes >= 5
            ? {
                timingMode: ServiceTimingMode.SINGLE_STAGE,
                durationMinutes: Math.min(
                  480,
                  Math.max(5, Math.floor(sub.durationMinutes))
                ),
              }
            : {
                timingMode: null,
                durationMinutes: null,
              };

        const cleanAttrs = (sub.attributes || []).filter(
          (a) => a.key.trim() !== "" && a.value.trim() !== ""
        );

        if (sub.id) {
          const existingSub = await tx.subService.findFirst({
            where: { id: sub.id, serviceId: targetServiceId },
            select: { id: true },
          });
          if (!existingSub) {
            throw new Error(`زیرسرویس «${sub.title}» در این خدمت یافت نشد.`);
          }

          await tx.subService.update({
            where: { id: sub.id },
            data: {
              title: sub.title,
              price: sub.price,
              attributes: cleanAttrs,
              ...subTimingData,
            },
          });

          await tx.serviceDefaultProduct.deleteMany({
            where: { subServiceId: sub.id },
          });

          if (subProducts.length > 0) {
            await tx.serviceDefaultProduct.createMany({
              data: subProducts.map((p) => ({
                subServiceId: sub.id!,
                clinicProductId: p.clinicProductId,
                quantity: p.quantity,
              })),
            });
          }
        } else {
          await tx.subService.create({
            data: {
              serviceId: targetServiceId,
              title: sub.title,
              price: sub.price,
              attributes: cleanAttrs,
              ...subTimingData,
              defaultProducts:
                subProducts.length > 0
                  ? {
                      create: subProducts.map((p) => ({
                        clinicProductId: p.clinicProductId,
                        quantity: p.quantity,
                      })),
                    }
                  : undefined,
            },
          });
        }
      }

      return {
        serviceId: targetServiceId,
        serviceTitle: cleanServiceTitle,
        subServicesCount: cleanSubs.length,
      };
    });

    invalidateClinicSttHintsCache(ctx.clinicId);
    revalidatePath("/clinic-dashboard/services");
    revalidatePath("/clinic-dashboard/settings/appointments/staff-schedule");
    return { success: true, ...saved };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره کاتالوگ خدمات.",
    };
  }
}

/**
 * اتصال مستقیم به هسته رسمی ثبت / ویرایش نوبت کلینیک (با بررسی شیفت، اتاق، تداخل و اعلان)
 */
export async function confirmAiUpsertAppointment(
  input: DraftCreateAppointmentPayload
): Promise<UpsertAppointmentResult> {
  const res = await upsertAppointmentAction({
    id: input.appointmentId,
    clientId: input.clientId,
    serviceId: input.serviceId,
    subServiceId: input.subServiceId ?? null,
    therapistId: input.therapistId ?? null,
    spaceId: input.spaceId ?? null,
    dateInput: input.dateIso,
    startTime: input.startTime,
    bookingSource: AppointmentBookingSource.MANUAL,
    status: AppointmentStatus.CONFIRMED,
    allowManualOverride: Boolean(input.allowManualOverride),
    overrideReason: input.allowManualOverride
      ? input.overrideReason?.trim() || "ثبت از طریق دستیار هوشمند با هماهنگی ویژه"
      : null,
    notes: input.notes?.trim() || null,
  });

  if (res.success) {
    const ctx = await getCurrentClinicContext();
    if (ctx) invalidateClinicSttHintsCache(ctx.clinicId);
  }

  return res;
}

/**
 * اتصال مستقیم به هسته رسمی لغو نوبت (همراه با اعمال قوانین بیعانه و ارسال اعلان)
 */
export async function confirmAiCancelAppointment(input: {
  appointmentId: string;
  cancellationReason?: string;
}): Promise<{ success: boolean; error?: string }> {
  return updateAppointmentStatusAction({
    appointmentId: input.appointmentId,
    status: AppointmentStatus.CANCELED,
    cancellationReason: input.cancellationReason || "لغو توسط کلینیک",
  });
}
