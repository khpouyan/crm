// app/clinic-dashboard/(dashboard)/percase-commission/actions.ts
"use server";

import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";

async function authorizeCommissionAccess(
  ctx: NonNullable<Awaited<ReturnType<typeof getCurrentClinicContext>>>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const moduleEnabled = await hasClinicModuleAccess(ctx.clinicId, "commission");
  if (!moduleEnabled) {
    return {
      ok: false,
      error: "ماژول کمیسیون و پرکیس برای این کلینیک فعال نیست.",
    };
  }
  const hasPerm =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "finance.commission");
  if (!hasPerm) {
    return {
      ok: false,
      error: "شما مجوز دسترسی به کمیسیون و پرکیس را ندارید.",
    };
  }
  return { ok: true };
}

export type CommissionRole = "THERAPIST" | "ASSISTANT" | "REFERRER";
export type CalcType = "PERCENT" | "FIXED_AMOUNT";
export type BaseType = "GROSS" | "AFTER_PURCHASE" | "AFTER_SELL" | "PROFIT";

export interface CommissionDefaultSettings {
  deductPurchaseCost: boolean;
  removeProductCost: boolean;
  profitShare: boolean;
  deductDiscount: boolean;
  addExtraCharge: boolean;
  deductCreditFeeFromStaff: boolean;
  deductCreditFeeFromClinic: boolean;
}

const DEFAULT_COMMISSION_SETTINGS: CommissionDefaultSettings = {
  deductPurchaseCost: true,
  removeProductCost: false,
  profitShare: false,
  deductDiscount: false,
  addExtraCharge: false,
  deductCreditFeeFromStaff: false,
  deductCreditFeeFromClinic: false,
};

function parseCommissionDefaultSettings(
  rawConfig: unknown
): CommissionDefaultSettings {
  if (!rawConfig || typeof rawConfig !== "object") {
    return { ...DEFAULT_COMMISSION_SETTINGS };
  }
  const cfg = rawConfig as Record<string, unknown>;
  const saved = cfg.commissionDefaults;
  if (!saved || typeof saved !== "object") {
    return { ...DEFAULT_COMMISSION_SETTINGS };
  }
  const obj = saved as Record<string, unknown>;
  return {
    deductPurchaseCost:
      typeof obj.deductPurchaseCost === "boolean"
        ? obj.deductPurchaseCost
        : DEFAULT_COMMISSION_SETTINGS.deductPurchaseCost,
    removeProductCost: Boolean(obj.removeProductCost),
    profitShare: Boolean(obj.profitShare),
    deductDiscount: Boolean(obj.deductDiscount),
    addExtraCharge: Boolean(obj.addExtraCharge),
    deductCreditFeeFromStaff: Boolean(obj.deductCreditFeeFromStaff),
    deductCreditFeeFromClinic: Boolean(obj.deductCreditFeeFromClinic),
  };
}

export async function saveCommissionDefaultSettingsAction(
  settings: CommissionDefaultSettings
) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
  const auth = await authorizeCommissionAccess(ctx);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { fileCompletenessConfig: true },
    });

    const prevConfig =
      clinic?.fileCompletenessConfig &&
      typeof clinic.fileCompletenessConfig === "object"
        ? { ...(clinic.fileCompletenessConfig as Record<string, unknown>) }
        : {};

    const cleanSettings: CommissionDefaultSettings = {
      deductPurchaseCost: Boolean(settings.deductPurchaseCost),
      removeProductCost: Boolean(settings.removeProductCost),
      profitShare: Boolean(settings.profitShare),
      deductDiscount: Boolean(settings.deductDiscount),
      addExtraCharge: Boolean(settings.addExtraCharge),
      deductCreditFeeFromStaff: Boolean(settings.deductCreditFeeFromStaff),
      deductCreditFeeFromClinic: Boolean(settings.deductCreditFeeFromClinic),
    };

    await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        fileCompletenessConfig: {
          ...prevConfig,
          commissionDefaults: cleanSettings,
        } as never,
      },
    });

    revalidatePath("/clinic-dashboard/percase-commission");
    revalidatePath("/clinic-dashboard/percase-commission/transactions");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ذخیره تنظیمات پیش‌فرض کمیسیون.",
    };
  }
}

export interface CommissionRuleInput {
  id?: string;
  clinicUserId: string;
  role: CommissionRole;
  serviceId?: string | null;
  subServiceId?: string | null;
  calcType: CalcType;
  value: number;
  baseType: BaseType;
  deductPurchaseCost?: boolean;
  removeProductCost?: boolean;
  profitShare?: boolean;
  deductDiscount?: boolean;
  addExtraCharge?: boolean;
  deductCreditFeeFromStaff?: boolean;
  deductCreditFeeFromClinic?: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  isActive?: boolean;
}

export interface AppliedRuleInfo {
  id: string;
  role: string;
  calcType: string;
  value: number;
  baseType: string;
  deductPurchaseCost: boolean;
  removeProductCost: boolean;
  profitShare: boolean;
  deductDiscount: boolean;
  addExtraCharge: boolean;
  deductCreditFeeFromStaff: boolean;
  deductCreditFeeFromClinic: boolean;
}

export async function upsertCommissionRuleAction(input: CommissionRuleInput) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
  const auth = await authorizeCommissionAccess(ctx);
  if (!auth.ok) return { success: false, error: auth.error };

  const clinicUserId = input.clinicUserId?.trim();
  if (!clinicUserId || clinicUserId === "NONE") {
    return { success: false, error: "انتخاب پرسنل الزامی است." };
  }

  const value = Math.max(0, Number(input.value) || 0);
  if (input.calcType === "PERCENT" && value > 100) {
    return { success: false, error: "درصد نمی‌تواند بیشتر از ۱۰۰ باشد." };
  }

  const clinicUser = await prisma.clinicUser.findFirst({
    where: { id: clinicUserId, clinicId: ctx.clinicId, deletedAt: null },
    select: {
      id: true,
      canBeTherapist: true,
      canBeAssistant: true,
      canBeReferrer: true,
    },
  });
  if (!clinicUser) {
    return { success: false, error: "پرسنل موردنظر در این کلینیک یافت نشد." };
  }

  if (input.role === "THERAPIST" && !clinicUser.canBeTherapist) {
    return { success: false, error: "این فرد مجوز نقش درمانگر را ندارد." };
  }
  if (input.role === "ASSISTANT" && !clinicUser.canBeAssistant) {
    return { success: false, error: "این فرد مجوز نقش دستیار درمان را ندارد." };
  }
  if (input.role === "REFERRER" && !clinicUser.canBeReferrer) {
    return { success: false, error: "این فرد مجوز نقش معرف را ندارد." };
  }

  const cleanServiceId =
    input.serviceId && input.serviceId !== "ALL" ? input.serviceId : null;
  const cleanSubServiceId =
    cleanServiceId && input.subServiceId && input.subServiceId !== "ALL"
      ? input.subServiceId
      : null;

  if (cleanSubServiceId && !cleanServiceId) {
    return {
      success: false,
      error: "برای انتخاب زیرسرویس، سرویس باید انتخاب شود.",
    };
  }

  if (cleanServiceId) {
    const validService = await prisma.service.findFirst({
      where: { id: cleanServiceId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!validService) {
      return { success: false, error: "سرویس انتخاب‌شده معتبر نیست." };
    }
  }

  if (cleanSubServiceId) {
    const validSubService = await prisma.subService.findFirst({
      where: {
        id: cleanSubServiceId,
        serviceId: cleanServiceId!,
        service: { clinicId: ctx.clinicId },
      },
      select: { id: true },
    });
    if (!validSubService) {
      return { success: false, error: "زیرسرویس انتخاب‌شده معتبر نیست." };
    }
  }

  const effectiveFrom = input.effectiveFrom ? new Date(input.effectiveFrom) : null;
  const effectiveTo = input.effectiveTo ? new Date(input.effectiveTo) : null;
  if (effectiveFrom) effectiveFrom.setHours(0, 0, 0, 0);
  if (effectiveTo) effectiveTo.setHours(23, 59, 59, 999);

  if (effectiveFrom && effectiveTo && effectiveFrom > effectiveTo) {
    return {
      success: false,
      error: "تاریخ شروع بازه نمی‌تواند بزرگ‌تر از تاریخ پایان باشد.",
    };
  }

  try {
    const data = {
      clinicUserId,
      role: input.role,
      serviceId: cleanServiceId,
      subServiceId: cleanSubServiceId,
      calcType: input.calcType,
      value,
      baseType: input.baseType,
      deductPurchaseCost: Boolean(input.deductPurchaseCost),
      removeProductCost: Boolean(input.removeProductCost),
      profitShare: Boolean(input.profitShare),
      deductDiscount: Boolean(input.deductDiscount),
      addExtraCharge: Boolean(input.addExtraCharge),
      deductCreditFeeFromStaff: Boolean(input.deductCreditFeeFromStaff),
      deductCreditFeeFromClinic: Boolean(input.deductCreditFeeFromClinic),
      effectiveFrom,
      effectiveTo,
      isActive: input.isActive ?? true,
    };

    if (input.id) {
      await prisma.commissionRule.updateMany({
        where: { id: input.id, clinicId: ctx.clinicId },
        data,
      });
    } else {
      await prisma.commissionRule.create({
        data: {
          clinicId: ctx.clinicId,
          ...data,
        },
      });
    }

    revalidatePath("/clinic-dashboard/percase-commission");
    revalidatePath("/clinic-dashboard/percase-commission/transactions");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره قانون کمیسیون.",
    };
  }
}

export async function deleteCommissionRuleAction(id: string) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
  const auth = await authorizeCommissionAccess(ctx);
  if (!auth.ok) return { success: false, error: auth.error };

  await prisma.commissionRule.deleteMany({
    where: { id, clinicId: ctx.clinicId },
  });

  revalidatePath("/clinic-dashboard/percase-commission");
  revalidatePath("/clinic-dashboard/percase-commission/transactions");
  return { success: true };
}

export async function getCommissionRules(params?: {
  clinicUserId?: string | null;
  role?: CommissionRole | null;
  isActive?: boolean | null;
}) {
  noStore();
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
  const auth = await authorizeCommissionAccess(ctx);
  if (!auth.ok) return { success: false, error: auth.error };

  const rules = await prisma.commissionRule.findMany({
    where: {
      clinicId: ctx.clinicId,
      clinicUserId: params?.clinicUserId || undefined,
      role: params?.role || undefined,
      isActive: params?.isActive ?? undefined,
    },
    select: {
      id: true,
      clinicUserId: true,
      role: true,
      serviceId: true,
      subServiceId: true,
      calcType: true,
      value: true,
      baseType: true,
      deductPurchaseCost: true,
      removeProductCost: true,
      profitShare: true,
      deductDiscount: true,
      addExtraCharge: true,
      deductCreditFeeFromStaff: true,
      deductCreditFeeFromClinic: true,
      effectiveFrom: true,
      effectiveTo: true,
      isActive: true,
      clinicUser: {
        select: {
          jobTitle: true,
          user: { select: { fullName: true } },
        },
      },
      service: { select: { id: true, title: true } },
      subService: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: rules };
}

export interface CommissionTransactionFilters {
  fromDate?: string | null;
  toDate?: string | null;
  serviceIds?: string[] | null;
  subServiceIds?: string[] | null;
  personId?: string | null;
  role?: CommissionRole | null;
  page?: number;
  pageSize?: number;
}

export interface CommissionTransactionRow {
  id: string;
  clientId: string;
  performedAtIso: string;
  clientName: string;
  clientPhone: string;
  serviceTitle: string;
  subServiceTitle: string;
  therapistName: string | null;
  therapistShare: number;
  therapistRule: AppliedRuleInfo | null;
  assistantNames: string;
  assistantShare: number;
  assistantRules: Array<{
    name: string;
    rule: AppliedRuleInfo | null;
    share: number;
  }>;
  referrerName: string | null;
  referrerShare: number;
  referrerRule: AppliedRuleInfo | null;
  clinicShare: number;
  serviceAmount: number;
  consumablesText: string;
  purchaseCost: number;
  sellCost: number;
  productProfit: number;
  discountShare: number;
  extraChargeShare: number;
  posAmount: number;
  cardToCardAmount: number;
  cashAmount: number;
  walletAmount: number;
  creditAmount: number;
  installmentsAmount: number;
  creditTotalFeeAmount: number;
  creditClientFeeAmount: number;
  creditAssumedFeeAmount: number;
  netServiceAmount: number;
  commissionAmount: number;
}

export interface StaffCommissionSummaryRow {
  clinicUserId: string;
  fullName: string;
  therapistShare: number;
  assistantShare: number;
  referrerShare: number;
  totalShare: number;
}

export interface CommissionSummaryTotals {
  clinicTotal: number;
  therapistTotal: number;
  assistantTotal: number;
  referrerTotal: number;
  staffGrandTotal: number;
  serviceGrandTotal: number;
}

export async function getCommissionTransactions(
  filters: CommissionTransactionFilters
) {
  noStore();

  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
  const auth = await authorizeCommissionAccess(ctx);
  if (!auth.ok) return { success: false, error: auth.error };

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 50));
  const skip = (page - 1) * pageSize;

  const fromDate = filters.fromDate ? new Date(filters.fromDate) : undefined;
  if (fromDate) fromDate.setHours(0, 0, 0, 0);

  const toDate = filters.toDate ? new Date(filters.toDate) : undefined;
  if (toDate) toDate.setHours(23, 59, 59, 999);

  const andConditions: Record<string, unknown>[] = [
    { client: { clinicId: ctx.clinicId } },
  ];

  if (fromDate || toDate) {
    const range: Record<string, Date> = {};
    if (fromDate) range.gte = fromDate;
    if (toDate) range.lte = toDate;
    andConditions.push({ performedAt: range });
  }

  const cleanServiceIds = (filters.serviceIds || []).filter(
    (id) => id && id !== "ALL"
  );
  const cleanSubServiceIds = (filters.subServiceIds || []).filter(
    (id) => id && id !== "ALL"
  );

  if (cleanServiceIds.length > 0 && cleanSubServiceIds.length > 0) {
    andConditions.push({
      OR: [
        { subServiceId: { in: cleanSubServiceIds } },
        { subService: { serviceId: { in: cleanServiceIds } } },
      ],
    });
  } else if (cleanSubServiceIds.length > 0) {
    andConditions.push({ subServiceId: { in: cleanSubServiceIds } });
  } else if (cleanServiceIds.length > 0) {
    andConditions.push({ subService: { serviceId: { in: cleanServiceIds } } });
  }

  if (filters.personId && filters.personId !== "ALL") {
    if (filters.role === "THERAPIST") {
      andConditions.push({ therapistId: filters.personId });
    } else if (filters.role === "REFERRER") {
      andConditions.push({ referrerId: filters.personId });
    } else if (filters.role === "ASSISTANT") {
      andConditions.push({ assistants: { some: { id: filters.personId } } });
    } else {
      andConditions.push({
        OR: [
          { therapistId: filters.personId },
          { referrerId: filters.personId },
          { assistants: { some: { id: filters.personId } } },
        ],
      });
    }
  } else if (filters.role) {
    if (filters.role === "THERAPIST") {
      andConditions.push({ therapistId: { not: null } });
    } else if (filters.role === "REFERRER") {
      andConditions.push({ referrerId: { not: null } });
    } else if (filters.role === "ASSISTANT") {
      andConditions.push({ assistants: { some: {} } });
    }
  }

  const where = { AND: andConditions };

  const baseServiceSelect = {
    id: true,
    clientId: true,
    performedAt: true,
    finalPrice: true,
    subServiceId: true,
    therapistId: true,
    therapistNameSnapshot: true,
    referrerId: true,
    subService: {
      select: {
        id: true,
        title: true,
        service: { select: { id: true, title: true } },
      },
    },
    therapist: {
      select: {
        id: true,
        jobTitle: true,
        user: { select: { fullName: true } },
      },
    },
    referrer: {
      select: {
        id: true,
        jobTitle: true,
        user: { select: { fullName: true } },
      },
    },
    assistants: {
      select: {
        id: true,
        jobTitle: true,
        user: { select: { fullName: true } },
      },
    },
    usedConsumables: {
      select: { quantity: true, unitCost: true, sellingPrice: true },
    },
    invoice: {
      select: {
        subTotalAmount: true,
        discountAmount: true,
        extraChargeAmount: true,
        creditFeeAmount: true,
        payments: {
          select: {
            paymentMethod: true,
            amount: true,
            creditPrincipal: true,
            creditClientFee: true,
            creditClinicCost: true,
          },
        },
        installments: {
          select: {
            amount: true,
          },
        },
      },
    },
  } as const;

  const detailServiceSelect = {
    ...baseServiceSelect,
    usedConsumables: {
      select: {
        quantity: true,
        unitCost: true,
        sellingPrice: true,
        clinicProduct: { select: { name: true, unit: true } },
      },
    },
    client: {
      select: {
        fullName: true,
        user: { select: { fullName: true, phone: true } },
      },
    },
  } as const;

  const [providedServices, allMatchingServices, allRules, clinicRecord] =
    await Promise.all([
      prisma.providedService.findMany({
        where,
        select: detailServiceSelect,
        orderBy: { performedAt: "desc" },
        skip,
        take: pageSize,
      }),
      prisma.providedService.findMany({
        where,
        select: baseServiceSelect,
        orderBy: { performedAt: "desc" },
      }),
      prisma.commissionRule.findMany({
        where: { clinicId: ctx.clinicId, isActive: true },
        select: {
          id: true,
          clinicUserId: true,
          role: true,
          serviceId: true,
          subServiceId: true,
          calcType: true,
          value: true,
          baseType: true,
          deductPurchaseCost: true,
          removeProductCost: true,
          profitShare: true,
          deductDiscount: true,
          addExtraCharge: true,
          deductCreditFeeFromStaff: true,
          deductCreditFeeFromClinic: true,
          effectiveFrom: true,
          effectiveTo: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { fileCompletenessConfig: true },
      }),
    ]);

  const globalDefaults = parseCommissionDefaultSettings(
    clinicRecord?.fileCompletenessConfig
  );
  const totalCount = allMatchingServices.length;

  type RuleItem = (typeof allRules)[number];
  type BaseServiceItem = (typeof allMatchingServices)[number];
  type DetailServiceItem = (typeof providedServices)[number];

  const rulesByPersonRole = new Map<string, RuleItem[]>();
  for (const rule of allRules) {
    const key = `${rule.clinicUserId}:${rule.role}`;
    const arr = rulesByPersonRole.get(key) || [];
    arr.push(rule);
    rulesByPersonRole.set(key, arr);
  }

  function findBestRule(
    personId: string,
    role: CommissionRole,
    serviceId: string,
    subServiceId: string,
    performedAt: Date
  ): RuleItem | undefined {
    const candidates = (rulesByPersonRole.get(`${personId}:${role}`) || []).filter(
      (r) => {
        if (r.effectiveFrom && performedAt < new Date(r.effectiveFrom)) return false;
        if (r.effectiveTo && performedAt > new Date(r.effectiveTo)) return false;
        return true;
      }
    );
    if (candidates.length === 0) return undefined;

    const exact = candidates.find(
      (r) => r.serviceId === serviceId && r.subServiceId === subServiceId
    );
    if (exact) return exact;

    const serviceLevel = candidates.find(
      (r) => r.serviceId === serviceId && r.subServiceId === null
    );
    if (serviceLevel) return serviceLevel;

    return candidates.find((r) => r.serviceId === null && r.subServiceId === null);
  }

  function toAppliedRuleInfo(rule: RuleItem): AppliedRuleInfo {
    return {
      id: rule.id,
      role: rule.role,
      calcType: rule.calcType,
      value: rule.value,
      baseType: rule.baseType,
      deductPurchaseCost: rule.deductPurchaseCost,
      removeProductCost: rule.removeProductCost,
      profitShare: rule.profitShare,
      deductDiscount: rule.deductDiscount,
      addExtraCharge: rule.addExtraCharge,
      deductCreditFeeFromStaff: rule.deductCreditFeeFromStaff,
      deductCreditFeeFromClinic: rule.deductCreditFeeFromClinic,
    };
  }

  function computeShareForRule(
    servicePrice: number,
    purchaseCost: number,
    sellCost: number,
    productProfit: number,
    discountShare: number,
    extraChargeShare: number,
    creditAssumedFeeShare: number,
    rule: RuleItem
  ): number {
    if (rule.calcType === "FIXED_AMOUNT") {
      return Math.max(0, Math.round(Number(rule.value) || 0));
    }

    let base = servicePrice;

    switch (rule.baseType) {
      case "GROSS":
        base = servicePrice;
        break;
      case "AFTER_PURCHASE":
        base = Math.max(0, servicePrice - purchaseCost);
        break;
      case "AFTER_SELL":
        base = Math.max(0, servicePrice - sellCost);
        break;
      case "PROFIT":
        base = Math.max(0, servicePrice - purchaseCost + productProfit);
        break;
    }

    if (rule.deductPurchaseCost && rule.baseType !== "AFTER_PURCHASE") {
      base = Math.max(0, base - purchaseCost);
    }
    if (rule.removeProductCost && rule.baseType !== "AFTER_SELL") {
      base = Math.max(0, base - sellCost);
    }
    if (rule.deductDiscount) {
      base = Math.max(0, base - discountShare);
    }
    if (rule.addExtraCharge) {
      base = Math.max(0, base - extraChargeShare);
    }
    if (rule.deductCreditFeeFromStaff) {
      base = Math.max(0, base - creditAssumedFeeShare);
    }
    if (rule.profitShare && rule.baseType !== "PROFIT") {
      base = base + productProfit;
    }

    return Math.round((Math.max(0, base) * Number(rule.value)) / 100);
  }

  function computeServiceShares(ps: BaseServiceItem) {
    const servicePrice = Number(ps.finalPrice) || 0;

    const purchaseCost = ps.usedConsumables.reduce(
      (sum, uc) => sum + Number(uc.quantity) * Number(uc.unitCost),
      0
    );
    const sellCost = ps.usedConsumables.reduce(
      (sum, uc) =>
        sum + Number(uc.quantity) * Number(uc.sellingPrice ?? uc.unitCost),
      0
    );
    const productProfit = Math.max(0, sellCost - purchaseCost);

    let discountShare = 0;
    let extraChargeShare = 0;
    let posAmount = 0;
    let cardToCardAmount = 0;
    let cashAmount = 0;
    let walletAmount = 0;
    let creditAmount = 0;
    let installmentsAmount = 0;
    let creditTotalFeeAmount = 0;
    let creditClientFeeAmount = 0;
    let creditAssumedFeeAmount = 0;
    let creditAssumedFeeShare = 0;

    if (ps.invoice) {
      const denom =
        ps.invoice.subTotalAmount > 0
          ? ps.invoice.subTotalAmount
          : Math.max(servicePrice, 1);
      const ratio = Math.min(1, servicePrice / denom);

      discountShare = Math.round((ps.invoice.discountAmount || 0) * ratio);
      extraChargeShare = Math.round((ps.invoice.extraChargeAmount || 0) * ratio);

      for (const p of ps.invoice.payments || []) {
        const amt = Number(p.amount) || 0;
        if (p.paymentMethod === "POS") posAmount += amt;
        else if (p.paymentMethod === "CARD_TO_CARD") cardToCardAmount += amt;
        else if (p.paymentMethod === "CASH") cashAmount += amt;
        else if (p.paymentMethod === "WALLET") walletAmount += amt;
        else if (p.paymentMethod === "CREDIT") {
          creditAmount += amt;
          const clientFee = Number(p.creditClientFee) || 0;
          const totalFee = Math.max(Number(p.creditClinicCost) || 0, clientFee);
          creditClientFeeAmount += clientFee;
          creditTotalFeeAmount += totalFee;
        }
      }

      if (
        creditTotalFeeAmount === 0 &&
        (ps.invoice.creditFeeAmount || 0) > 0
      ) {
        creditClientFeeAmount = Number(ps.invoice.creditFeeAmount) || 0;
        creditTotalFeeAmount = creditClientFeeAmount;
      }

      creditAssumedFeeAmount = Math.max(
        0,
        creditTotalFeeAmount - creditClientFeeAmount
      );
      creditAssumedFeeShare = Math.round(creditAssumedFeeAmount * ratio);

      installmentsAmount = (ps.invoice.installments || []).reduce(
        (sum, inst) => sum + (Number(inst.amount) || 0),
        0
      );
    }

    const serviceId = ps.subService.service.id;
    const subServiceId = ps.subService.id;

    let therapistShare = 0;
    let therapistRule: AppliedRuleInfo | null = null;

    const assistantRules: Array<{
      name: string;
      rule: AppliedRuleInfo | null;
      share: number;
    }> = [];

    let referrerShare = 0;
    let referrerRule: AppliedRuleInfo | null = null;
    let shouldDeductCreditFeeFromClinic = false;
    let hasAnyMatchedRule = false;

    if (ps.therapistId) {
      const rule = findBestRule(
        ps.therapistId,
        "THERAPIST",
        serviceId,
        subServiceId,
        ps.performedAt
      );
      if (rule) {
        hasAnyMatchedRule = true;
        therapistRule = toAppliedRuleInfo(rule);
        if (rule.deductCreditFeeFromClinic) {
          shouldDeductCreditFeeFromClinic = true;
        }
        therapistShare = computeShareForRule(
          servicePrice,
          purchaseCost,
          sellCost,
          productProfit,
          discountShare,
          extraChargeShare,
          creditAssumedFeeShare,
          rule
        );
      }
    }

    for (const assistant of ps.assistants) {
      const rule = findBestRule(
        assistant.id,
        "ASSISTANT",
        serviceId,
        subServiceId,
        ps.performedAt
      );
      if (rule) {
        hasAnyMatchedRule = true;
        if (rule.deductCreditFeeFromClinic) {
          shouldDeductCreditFeeFromClinic = true;
        }
      }
      const share = rule
        ? computeShareForRule(
            servicePrice,
            purchaseCost,
            sellCost,
            productProfit,
            discountShare,
            extraChargeShare,
            creditAssumedFeeShare,
            rule
          )
        : 0;
      assistantRules.push({
        name: assistant.user?.fullName || assistant.jobTitle || "دستیار",
        rule: rule ? toAppliedRuleInfo(rule) : null,
        share,
      });
    }

    const assistantShare = assistantRules.reduce((s, a) => s + a.share, 0);

    if (ps.referrerId) {
      const rule = findBestRule(
        ps.referrerId,
        "REFERRER",
        serviceId,
        subServiceId,
        ps.performedAt
      );
      if (rule) {
        hasAnyMatchedRule = true;
        referrerRule = toAppliedRuleInfo(rule);
        if (rule.deductCreditFeeFromClinic) {
          shouldDeductCreditFeeFromClinic = true;
        }
        referrerShare = computeShareForRule(
          servicePrice,
          purchaseCost,
          sellCost,
          productProfit,
          discountShare,
          extraChargeShare,
          creditAssumedFeeShare,
          rule
        );
      }
    }

    const totalStaffCommission = therapistShare + assistantShare + referrerShare;

    // اگر هیچ قانونی برای این خدمت تعریف نشده باشد، گزارش کلی از تنظیمات پیش‌فرض ذخیره‌شده کلینیک استفاده می‌کند
    let netServiceAmount: number;
    let clinicShare: number;

    if (!hasAnyMatchedRule) {
      let base = servicePrice;
      if (globalDefaults.deductPurchaseCost) {
        base = Math.max(0, base - purchaseCost);
      }
      if (globalDefaults.removeProductCost) {
        base = Math.max(0, base - sellCost);
      }
      if (globalDefaults.deductDiscount) {
        base = Math.max(0, base - discountShare);
      }
      if (globalDefaults.addExtraCharge) {
        base = Math.max(0, base - extraChargeShare);
      }
      if (globalDefaults.profitShare) {
        base = base + productProfit;
      }
      netServiceAmount = Math.max(0, base);
      const clinicCreditDeduction = globalDefaults.deductCreditFeeFromClinic
        ? creditAssumedFeeShare
        : 0;
      clinicShare = Math.max(0, netServiceAmount - clinicCreditDeduction);
    } else {
      netServiceAmount = Math.max(0, servicePrice - purchaseCost);
      const clinicCreditDeduction = shouldDeductCreditFeeFromClinic
        ? creditAssumedFeeShare
        : 0;
      clinicShare = Math.max(
        0,
        netServiceAmount - totalStaffCommission - clinicCreditDeduction
      );
    }

    return {
      servicePrice,
      purchaseCost,
      sellCost,
      productProfit,
      discountShare,
      extraChargeShare,
      posAmount,
      cardToCardAmount,
      cashAmount,
      walletAmount,
      creditAmount,
      installmentsAmount,
      creditTotalFeeAmount,
      creditClientFeeAmount,
      creditAssumedFeeAmount,
      netServiceAmount,
      therapistShare,
      therapistRule,
      assistantShare,
      assistantRules,
      referrerShare,
      referrerRule,
      totalStaffCommission,
      clinicShare,
    };
  }

  const summaryCards: CommissionSummaryTotals = {
    clinicTotal: 0,
    therapistTotal: 0,
    assistantTotal: 0,
    referrerTotal: 0,
    staffGrandTotal: 0,
    serviceGrandTotal: 0,
  };

  const staffSummaryMap = new Map<string, StaffCommissionSummaryRow>();
  function addStaffSummary(
    clinicUserId: string,
    fullName: string,
    role: CommissionRole,
    amount: number
  ) {
    if (amount <= 0) return;
    const existing = staffSummaryMap.get(clinicUserId) || {
      clinicUserId,
      fullName,
      therapistShare: 0,
      assistantShare: 0,
      referrerShare: 0,
      totalShare: 0,
    };
    if (role === "THERAPIST") existing.therapistShare += amount;
    else if (role === "ASSISTANT") existing.assistantShare += amount;
    else if (role === "REFERRER") existing.referrerShare += amount;
    existing.totalShare += amount;
    staffSummaryMap.set(clinicUserId, existing);
  }

  for (const ps of allMatchingServices) {
    const calc = computeServiceShares(ps);
    summaryCards.clinicTotal += calc.clinicShare;
    summaryCards.therapistTotal += calc.therapistShare;
    summaryCards.assistantTotal += calc.assistantShare;
    summaryCards.referrerTotal += calc.referrerShare;
    summaryCards.staffGrandTotal += calc.totalStaffCommission;
    summaryCards.serviceGrandTotal += calc.servicePrice;

    if (ps.therapistId && calc.therapistShare > 0) {
      addStaffSummary(
        ps.therapistId,
        ps.therapist?.user?.fullName || ps.therapistNameSnapshot || "درمانگر",
        "THERAPIST",
        calc.therapistShare
      );
    }
    for (const a of ps.assistants) {
      const matched = calc.assistantRules.find(
        (x) => x.name === (a.user?.fullName || a.jobTitle || "دستیار")
      );
      const share = matched?.share ?? 0;
      if (share > 0) {
        addStaffSummary(
          a.id,
          a.user?.fullName || a.jobTitle || "دستیار",
          "ASSISTANT",
          share
        );
      }
    }
    if (ps.referrerId && calc.referrerShare > 0) {
      addStaffSummary(
        ps.referrerId,
        ps.referrer?.user?.fullName || "معرف",
        "REFERRER",
        calc.referrerShare
      );
    }
  }

  const rows: CommissionTransactionRow[] = providedServices.map(
    (ps: DetailServiceItem) => {
      const calc = computeServiceShares(ps);
      const rawPhone = ps.client?.user?.phone || "";
      const clientPhone = rawPhone.startsWith("NO_PHONE_") ? "—" : rawPhone;

      const consumablesText =
        ps.usedConsumables.length > 0
          ? ps.usedConsumables
              .map(
                (uc) =>
                  `${uc.clinicProduct?.name || "کالا"} (${uc.quantity} ${
                    uc.clinicProduct?.unit || "عدد"
                  })`
              )
              .join("، ")
          : "—";

      let displayedCommission = calc.totalStaffCommission;
      if (filters.role === "THERAPIST") displayedCommission = calc.therapistShare;
      else if (filters.role === "ASSISTANT") displayedCommission = calc.assistantShare;
      else if (filters.role === "REFERRER") displayedCommission = calc.referrerShare;

      return {
        id: ps.id,
        clientId: ps.clientId,
        performedAtIso: ps.performedAt.toISOString(),
        clientName:
          ps.client?.fullName || ps.client?.user?.fullName || "بدون نام",
        clientPhone,
        serviceTitle: ps.subService.service.title,
        subServiceTitle: ps.subService.title,
        therapistName:
          ps.therapist?.user?.fullName || ps.therapistNameSnapshot || null,
        therapistShare: calc.therapistShare,
        therapistRule: calc.therapistRule,
        assistantNames:
          ps.assistants
            .map((a) => a.user?.fullName || a.jobTitle || "دستیار")
            .join("، ") || "",
        assistantShare: calc.assistantShare,
        assistantRules: calc.assistantRules,
        referrerName: ps.referrer?.user?.fullName || null,
        referrerShare: calc.referrerShare,
        referrerRule: calc.referrerRule,
        clinicShare: calc.clinicShare,
        serviceAmount: calc.servicePrice,
        consumablesText,
        purchaseCost: calc.purchaseCost,
        sellCost: calc.sellCost,
        productProfit: calc.productProfit,
        discountShare: calc.discountShare,
        extraChargeShare: calc.extraChargeShare,
        posAmount: calc.posAmount,
        cardToCardAmount: calc.cardToCardAmount,
        cashAmount: calc.cashAmount,
        walletAmount: calc.walletAmount,
        creditAmount: calc.creditAmount,
        installmentsAmount: calc.installmentsAmount,
        creditTotalFeeAmount: calc.creditTotalFeeAmount,
        creditClientFeeAmount: calc.creditClientFeeAmount,
        creditAssumedFeeAmount: calc.creditAssumedFeeAmount,
        netServiceAmount: calc.netServiceAmount,
        commissionAmount: displayedCommission,
      };
    }
  );

  const staffSummary = Array.from(staffSummaryMap.values()).sort(
    (a, b) => b.totalShare - a.totalShare
  );

  return {
    success: true,
    data: rows,
    summaryCards,
    staffSummary,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}
