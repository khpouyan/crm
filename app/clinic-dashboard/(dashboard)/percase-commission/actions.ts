// app/clinic-dashboard/(dashboard)/percase-commission/actions.ts
"use server";

import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";

function canManageCommission(
  ctx: NonNullable<Awaited<ReturnType<typeof getCurrentClinicContext>>>
) {
  return (
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "finance.commission")
  );
}

// ==========================================
// Types
// ==========================================

export type CommissionRole = "THERAPIST" | "ASSISTANT" | "REFERRER";
export type CalcType = "PERCENT" | "FIXED_AMOUNT";
export type BaseType = "GROSS" | "AFTER_PURCHASE" | "AFTER_SELL" | "PROFIT";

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
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  isActive?: boolean;
}

// ==========================================
// 1. قوانین کمیسیون و پرکیس
// ==========================================

export async function upsertCommissionRuleAction(input: CommissionRuleInput) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) return { success: false, error: "نشست کاربری معتبر نیست." };
  if (!canManageCommission(ctx)) {
    return {
      success: false,
      error: "شما مجوز مدیریت کمیسیون و پرکیس را ندارید.",
    };
  }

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
    revalidatePath("/clinic-dashboard/percase-commission/rules");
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
  if (!canManageCommission(ctx)) {
    return { success: false, error: "مجوز حذف ندارید." };
  }

  await prisma.commissionRule.deleteMany({
    where: { id, clinicId: ctx.clinicId },
  });

  revalidatePath("/clinic-dashboard/percase-commission");
  revalidatePath("/clinic-dashboard/percase-commission/rules");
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
  if (!canManageCommission(ctx)) {
    return {
      success: false,
      error: "شما مجوز نمایش قوانین کمیسیون را ندارید.",
    };
  }

  const rules = await prisma.commissionRule.findMany({
    where: {
      clinicId: ctx.clinicId,
      clinicUserId: params?.clinicUserId || undefined,
      role: params?.role || undefined,
      isActive: params?.isActive ?? undefined,
    },
    include: {
      clinicUser: {
        include: { user: { select: { fullName: true } } },
      },
      service: { select: { id: true, title: true } },
      subService: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: rules };
}

// ==========================================
// 2. تراکنش‌ها و کمیسیون محاسبه‌شده (بر اساس ProvidedService)
// ==========================================

export interface CommissionTransactionFilters {
  fromDate?: string | null;
  toDate?: string | null;
  serviceId?: string | null;
  subServiceId?: string | null;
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
  assistantNames: string;
  assistantShare: number;
  referrerName: string | null;
  referrerShare: number;
  clinicShare: number;
  serviceAmount: number;
  purchaseCost: number;
  sellCost: number;
  discountShare: number;
  extraChargeShare: number;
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
  if (!canManageCommission(ctx)) {
    return {
      success: false,
      error: "شما مجوز نمایش تراکنش‌ها را ندارید.",
    };
  }

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 50));
  const skip = (page - 1) * pageSize;

  const fromDate = filters.fromDate ? new Date(filters.fromDate) : undefined;
  if (fromDate) fromDate.setHours(0, 0, 0, 0);

  const toDate = filters.toDate ? new Date(filters.toDate) : undefined;
  if (toDate) toDate.setHours(23, 59, 59, 999);

  const where: Record<string, unknown> = {
    client: { clinicId: ctx.clinicId },
  };

  if (fromDate || toDate) {
    const range: Record<string, Date> = {};
    if (fromDate) range.gte = fromDate;
    if (toDate) range.lte = toDate;
    where.performedAt = range;
  }

  if (filters.serviceId && filters.serviceId !== "ALL") {
    where.subService = { serviceId: filters.serviceId };
  }
  if (filters.subServiceId && filters.subServiceId !== "ALL") {
    where.subServiceId = filters.subServiceId;
  }

  if (filters.personId && filters.personId !== "ALL") {
    if (filters.role === "THERAPIST") {
      where.therapistId = filters.personId;
    } else if (filters.role === "REFERRER") {
      where.referrerId = filters.personId;
    } else if (filters.role === "ASSISTANT") {
      where.assistants = { some: { id: filters.personId } };
    } else {
      where.OR = [
        { therapistId: filters.personId },
        { referrerId: filters.personId },
        { assistants: { some: { id: filters.personId } } },
      ];
    }
  } else if (filters.role) {
    if (filters.role === "THERAPIST") {
      where.therapistId = { not: null };
    } else if (filters.role === "REFERRER") {
      where.referrerId = { not: null };
    } else if (filters.role === "ASSISTANT") {
      where.assistants = { some: {} };
    }
  }

  // انتخاب حداقل فیلدهای موردنیاز برای کاهش فشار روی دیتابیس و بدون کش
  const serviceSelect = {
    id: true,
    clientId: true,
    performedAt: true,
    finalPrice: true,
    subServiceId: true,
    therapistId: true,
    therapistNameSnapshot: true,
    referrerId: true,
    client: {
      select: {
        fullName: true,
        user: { select: { fullName: true, phone: true } },
      },
    },
    subService: {
      select: {
        id: true,
        title: true,
        service: { select: { id: true, title: true } },
      },
    },
    therapist: {
      select: { id: true, jobTitle: true, user: { select: { fullName: true } } },
    },
    referrer: {
      select: { id: true, jobTitle: true, user: { select: { fullName: true } } },
    },
    assistants: {
      select: { id: true, jobTitle: true, user: { select: { fullName: true } } },
    },
    usedConsumables: {
      select: { quantity: true, unitCost: true, sellingPrice: true },
    },
    invoice: {
      select: {
        subTotalAmount: true,
        discountAmount: true,
        extraChargeAmount: true,
      },
    },
  } as const;

  const [providedServices, totalCount, allRules] = await Promise.all([
    prisma.providedService.findMany({
      where,
      select: serviceSelect,
      orderBy: { performedAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.providedService.count({ where }),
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
        effectiveFrom: true,
        effectiveTo: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  type RuleItem = (typeof allRules)[number];
  type ServiceItem = (typeof providedServices)[number];

  // نمایه‌سازی قوانین بر اساس کلید (clinicUserId + role) برای جلوگیری از کوئری‌های N+1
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

    // اولویت ۱: تطابق دقیق سرویس و زیرسرویس
    const exact = candidates.find(
      (r) => r.serviceId === serviceId && r.subServiceId === subServiceId
    );
    if (exact) return exact;

    // اولویت ۲: تطابق در سطح سرویس (همه زیرسرویس‌ها)
    const serviceLevel = candidates.find(
      (r) => r.serviceId === serviceId && r.subServiceId === null
    );
    if (serviceLevel) return serviceLevel;

    // اولویت ۳: قانون عمومی فرد برای همه خدمات
    return candidates.find((r) => r.serviceId === null && r.subServiceId === null);
  }

  function computeShareForRule(
    ps: ServiceItem,
    rule: RuleItem,
    purchaseCost: number,
    sellCost: number,
    discountShare: number,
    extraChargeShare: number
  ): number {
    const servicePrice = Number(ps.finalPrice) || 0;
    let base = servicePrice;

    // اعمال مبنای اصلی محاسبه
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
        base = Math.max(0, servicePrice - purchaseCost);
        break;
    }

    // فلگ‌های تکمیلی (بدون دوباره‌کم‌کردن اگر baseType قبلاً کم کرده باشد)
    if (rule.deductPurchaseCost && rule.baseType === "GROSS") {
      base = Math.max(0, base - purchaseCost);
    }
    if (rule.removeProductCost && rule.baseType !== "AFTER_SELL") {
      base = Math.max(0, servicePrice - sellCost);
    }
    if (rule.deductDiscount) {
      base = Math.max(0, base - discountShare);
    }
    if (rule.addExtraCharge) {
      base = base + extraChargeShare;
    }
    if (rule.profitShare) {
      const productProfit = Math.max(0, sellCost - purchaseCost);
      base = base + productProfit;
    }

    if (rule.calcType === "PERCENT") {
      return Math.round((base * Number(rule.value)) / 100);
    }
    return Math.round(Number(rule.value));
  }

  function computeServiceShares(ps: ServiceItem) {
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

    // محاسبه سهم تناسبی تخفیف و اضافه پرداخت در صورت وجود فاکتور
    let discountShare = 0;
    let extraChargeShare = 0;
    if (ps.invoice && ps.invoice.subTotalAmount > 0) {
      const ratio = Math.min(1, servicePrice / ps.invoice.subTotalAmount);
      discountShare = Math.round((ps.invoice.discountAmount || 0) * ratio);
      extraChargeShare = Math.round((ps.invoice.extraChargeAmount || 0) * ratio);
    }

    const serviceId = ps.subService.service.id;
    const subServiceId = ps.subService.id;

    let therapistShare = 0;
    const assistantBreakdown: Array<{ id: string; name: string; share: number }> = [];
    let referrerShare = 0;

    if (ps.therapistId) {
      const rule = findBestRule(
        ps.therapistId,
        "THERAPIST",
        serviceId,
        subServiceId,
        ps.performedAt
      );
      if (rule) {
        therapistShare = computeShareForRule(
          ps,
          rule,
          purchaseCost,
          sellCost,
          discountShare,
          extraChargeShare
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
      const share = rule
        ? computeShareForRule(
            ps,
            rule,
            purchaseCost,
            sellCost,
            discountShare,
            extraChargeShare
          )
        : 0;
      assistantBreakdown.push({
        id: assistant.id,
        name: assistant.user?.fullName || assistant.jobTitle || "دستیار",
        share,
      });
    }

    const assistantShare = assistantBreakdown.reduce((s, a) => s + a.share, 0);

    if (ps.referrerId) {
      const rule = findBestRule(
        ps.referrerId,
        "REFERRER",
        serviceId,
        subServiceId,
        ps.performedAt
      );
      if (rule) {
        referrerShare = computeShareForRule(
          ps,
          rule,
          purchaseCost,
          sellCost,
          discountShare,
          extraChargeShare
        );
      }
    }

    const totalStaffCommission = therapistShare + assistantShare + referrerShare;
    const netServiceAmount = Math.max(0, servicePrice - purchaseCost);
    const clinicShare = Math.max(0, netServiceAmount - totalStaffCommission);

    return {
      servicePrice,
      purchaseCost,
      sellCost,
      discountShare,
      extraChargeShare,
      netServiceAmount,
      therapistShare,
      assistantShare,
      assistantBreakdown,
      referrerShare,
      totalStaffCommission,
      clinicShare,
    };
  }

  const rows: CommissionTransactionRow[] = providedServices.map((ps) => {
    const calc = computeServiceShares(ps);
    const rawPhone = ps.client?.user?.phone || "";
    const clientPhone = rawPhone.startsWith("NO_PHONE_") ? "—" : rawPhone;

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
      assistantNames:
        ps.assistants
          .map((a) => a.user?.fullName || a.jobTitle || "دستیار")
          .join("، ") || "",
      assistantShare: calc.assistantShare,
      referrerName: ps.referrer?.user?.fullName || null,
      referrerShare: calc.referrerShare,
      clinicShare: calc.clinicShare,
      serviceAmount: calc.servicePrice,
      purchaseCost: calc.purchaseCost,
      sellCost: calc.sellCost,
      discountShare: calc.discountShare,
      extraChargeShare: calc.extraChargeShare,
      netServiceAmount: calc.netServiceAmount,
      commissionAmount: displayedCommission,
    };
  });

  // جمع‌بندی آماری صفحه و پرسنل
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

  for (const ps of providedServices) {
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
    for (const a of calc.assistantBreakdown) {
      addStaffSummary(a.id, a.name, "ASSISTANT", a.share);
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
