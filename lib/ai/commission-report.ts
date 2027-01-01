// lib/ai/commission-report.ts
import { prisma } from "@/lib/core/prisma";
import { hasPermission } from "@/lib/permissions";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { findBestMatches } from "@/lib/ai/fuzzy-match";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { formatDate, toShamsi } from "@/lib/localization/persian-date";
import type {
  ClinicToolContext,
  ToolExecutionResult,
} from "@/lib/ai/clinic-tools";

type CommissionRole = "THERAPIST" | "ASSISTANT" | "REFERRER";
type RoleFilter = "ALL" | CommissionRole;

interface CommissionDefaultSettings {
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

const TEHRAN_OFFSET_MS = 3.5 * 60 * 60 * 1000;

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

function getTehranDayRange(daysBack: number): { gte: Date; lte: Date } {
  const tehranNow = new Date(Date.now() + TEHRAN_OFFSET_MS);
  const startTehranMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate() - (daysBack - 1),
    0,
    0,
    0,
    0
  );
  const endTehranMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return {
    gte: new Date(startTehranMs - TEHRAN_OFFSET_MS),
    lte: new Date(endTehranMs - TEHRAN_OFFSET_MS),
  };
}

function parseJalaliBoundaryDate(
  raw: string,
  boundary: "start" | "end"
): { date: Date; jalali: string } | null {
  const clean = normalizePersianDigits(raw).trim();
  const match = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (!match) return null;

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  let gy = y;
  let gm = m - 1;
  let gd = d;

  if (y >= 1300 && y <= 1450) {
    const jy = y - 979;
    const jm = m - 1;
    const jd = d - 1;

    let jDayNo =
      365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4);
    for (let i = 0; i < jm; ++i) {
      jDayNo += i < 6 ? 31 : 30;
    }
    jDayNo += jd;

    let gDayNo = jDayNo + 79;
    gy = 1600 + 400 * Math.floor(gDayNo / 146097);
    gDayNo %= 146097;

    let leap = true;
    if (gDayNo >= 36525) {
      gDayNo--;
      gy += 100 * Math.floor(gDayNo / 36524);
      gDayNo %= 36524;
      if (gDayNo >= 365) gDayNo++;
      else leap = false;
    }

    gy += 4 * Math.floor(gDayNo / 1461);
    gDayNo %= 1461;

    if (gDayNo >= 366) {
      leap = false;
      gDayNo--;
      gy += Math.floor(gDayNo / 365);
      gDayNo %= 365;
    }

    const gDaysInMonth = [
      31,
      leap ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ];
    gm = 0;
    while (gm < 12 && gDayNo >= gDaysInMonth[gm]) {
      gDayNo -= gDaysInMonth[gm];
      gm++;
    }
    gd = gDayNo + 1;

    const noonCheck = new Date(Date.UTC(gy, gm, gd, 12, 0, 0));
    const roundTrip = toShamsi(noonCheck);
    if (roundTrip.year !== y || roundTrip.month !== m || roundTrip.day !== d) {
      return null;
    }
  } else if (y < 2000 || y > 2050) {
    return null;
  }

  const tehranMs =
    boundary === "start"
      ? Date.UTC(gy, gm, gd, 0, 0, 0, 0)
      : Date.UTC(gy, gm, gd, 23, 59, 59, 999);
  const date = new Date(tehranMs - TEHRAN_OFFSET_MS);
  if (Number.isNaN(date.getTime())) return null;

  const sh = toShamsi(new Date(Date.UTC(gy, gm, gd, 12, 0, 0)));
  const jalali = `${sh.year}/${String(sh.month).padStart(2, "0")}/${String(sh.day).padStart(2, "0")}`;
  return { date, jalali };
}

export async function executeStaffCommissionReport(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  const moduleEnabled = await hasClinicModuleAccess(ctx.clinicId, "commission");
  if (!moduleEnabled) {
    return {
      data: {
        error: "ماژول کمیسیون و پرکیس برای این کلینیک فعال نیست.",
      },
    };
  }

  if (
    !ctx.clinicUser.isOwner &&
    !hasPermission(ctx.clinicUser, "finance.commission")
  ) {
    return {
      data: {
        error:
          "شما مجوز مشاهده گزارش کمیسیون و پرکیس (finance.commission) را ندارید.",
      },
    };
  }

  const rawRole = String(args.role || "ALL").toUpperCase();
  const roleFilter: RoleFilter =
    rawRole === "THERAPIST" ||
    rawRole === "ASSISTANT" ||
    rawRole === "REFERRER"
      ? rawRole
      : "ALL";

  const daysBack = Math.min(Math.max(Number(args.daysBack || 30), 1), 365);
  const fromParsed = args.fromJalali
    ? parseJalaliBoundaryDate(String(args.fromJalali), "start")
    : null;
  const toParsed = args.toJalali
    ? parseJalaliBoundaryDate(String(args.toJalali), "end")
    : null;

  const dateRange =
    fromParsed || toParsed
      ? {
          gte: fromParsed?.date ?? new Date(0),
          lte: toParsed?.date ?? new Date(),
        }
      : getTehranDayRange(daysBack);

  const staffQuery = args.staffQuery ? String(args.staffQuery).trim() : "";
  const serviceQuery = args.serviceQuery
    ? String(args.serviceQuery).trim()
    : "";

  const [allStaff, allServices] = await Promise.all([
    staffQuery
      ? prisma.clinicUser.findMany({
          where: { clinicId: ctx.clinicId, deletedAt: null },
          select: {
            id: true,
            jobTitle: true,
            user: { select: { fullName: true } },
          },
        })
      : Promise.resolve([]),
    serviceQuery
      ? prisma.service.findMany({
          where: { clinicId: ctx.clinicId },
          select: {
            id: true,
            title: true,
            subServices: { select: { id: true, title: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  let matchedStaffId: string | undefined;
  let matchedStaffName: string | undefined;
  if (staffQuery) {
    const staffMatch = findBestMatches(
      staffQuery,
      allStaff,
      (s) => `${s.user.fullName || ""} ${s.jobTitle || ""}`,
      0.5,
      1
    )[0];
    if (!staffMatch) {
      return {
        data: { error: `پرسنلی نزدیک به «${staffQuery}» در کلینیک یافت نشد.` },
      };
    }
    matchedStaffId = staffMatch.item.id;
    matchedStaffName =
      staffMatch.item.user.fullName || staffMatch.item.jobTitle || "پرسنل";
  }

  let matchedServiceId: string | undefined;
  let matchedSubServiceId: string | undefined;
  let matchedServiceLabel: string | undefined;
  if (serviceQuery) {
    const parentMatch = findBestMatches(
      serviceQuery,
      allServices,
      (s) => s.title,
      0.55,
      1
    )[0];

    const flatSubs = allServices.flatMap((s) =>
      s.subServices.map((ss) => ({
        id: ss.id,
        serviceId: s.id,
        title: ss.title,
        parentTitle: s.title,
      }))
    );
    const subMatch = findBestMatches(
      serviceQuery,
      flatSubs,
      (ss) => `${ss.parentTitle} ${ss.title}`,
      0.55,
      1
    )[0];

    if (!parentMatch && !subMatch) {
      return {
        data: { error: `خدمتی نزدیک به «${serviceQuery}» در کلینیک یافت نشد.` },
      };
    }

    if (parentMatch && (!subMatch || parentMatch.score >= subMatch.score)) {
      matchedServiceId = parentMatch.item.id;
      matchedServiceLabel = parentMatch.item.title;
    } else if (subMatch) {
      matchedSubServiceId = subMatch.item.id;
      matchedServiceLabel = `${subMatch.item.parentTitle} - ${subMatch.item.title}`;
    }
  }

  const andConditions: Record<string, unknown>[] = [
    { client: { clinicId: ctx.clinicId } },
    { performedAt: dateRange },
  ];

  if (matchedSubServiceId) {
    andConditions.push({ subServiceId: matchedSubServiceId });
  } else if (matchedServiceId) {
    andConditions.push({ subService: { serviceId: matchedServiceId } });
  }

  if (matchedStaffId) {
    if (roleFilter === "THERAPIST") {
      andConditions.push({ therapistId: matchedStaffId });
    } else if (roleFilter === "REFERRER") {
      andConditions.push({ referrerId: matchedStaffId });
    } else if (roleFilter === "ASSISTANT") {
      andConditions.push({ assistants: { some: { id: matchedStaffId } } });
    } else {
      andConditions.push({
        OR: [
          { therapistId: matchedStaffId },
          { referrerId: matchedStaffId },
          { assistants: { some: { id: matchedStaffId } } },
        ],
      });
    }
  } else if (roleFilter !== "ALL") {
    if (roleFilter === "THERAPIST") {
      andConditions.push({ therapistId: { not: null } });
    } else if (roleFilter === "REFERRER") {
      andConditions.push({ referrerId: { not: null } });
    } else if (roleFilter === "ASSISTANT") {
      andConditions.push({ assistants: { some: {} } });
    }
  }

  const [matchingServices, allRules, clinicRecord] = await Promise.all([
    prisma.providedService.findMany({
      where: { AND: andConditions },
      select: {
        id: true,
        performedAt: true,
        finalPrice: true,
        subServiceId: true,
        therapistId: true,
        therapistNameSnapshot: true,
        referrerId: true,
        client: {
          select: {
            fullName: true,
            user: { select: { fullName: true } },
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
                creditClientFee: true,
                creditClinicCost: true,
              },
            },
          },
        },
      },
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

  type RuleItem = (typeof allRules)[number];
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
    const candidates = (
      rulesByPersonRole.get(`${personId}:${role}`) || []
    ).filter((r) => {
      if (r.effectiveFrom && performedAt < new Date(r.effectiveFrom)) {
        return false;
      }
      if (r.effectiveTo && performedAt > new Date(r.effectiveTo)) {
        return false;
      }
      return true;
    });
    if (candidates.length === 0) return undefined;

    return (
      candidates.find(
        (r) => r.serviceId === serviceId && r.subServiceId === subServiceId
      ) ||
      candidates.find(
        (r) => r.serviceId === serviceId && r.subServiceId === null
      ) ||
      candidates.find((r) => r.serviceId === null && r.subServiceId === null)
    );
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

  const totals = {
    servicesCount: matchingServices.length,
    serviceGrandTotalToman: 0,
    totalPurchaseCostToman: 0,
    therapistTotalToman: 0,
    assistantTotalToman: 0,
    referrerTotalToman: 0,
    staffGrandTotalToman: 0,
    clinicTotalToman: 0,
  };

  let servicesWithoutMatchedRule = 0;

  interface StaffAcc {
    clinicUserId: string;
    name: string;
    therapistToman: number;
    assistantToman: number;
    referrerToman: number;
    totalToman: number;
    servicesCount: number;
  }

  const staffMap = new Map<string, StaffAcc>();
  function addStaffShare(
    clinicUserId: string,
    name: string,
    role: CommissionRole,
    amount: number,
    countedIds: Set<string>
  ) {
    if (matchedStaffId && clinicUserId !== matchedStaffId) return;
    if (roleFilter !== "ALL" && role !== roleFilter) return;
    if (amount <= 0) return;

    const existing = staffMap.get(clinicUserId) || {
      clinicUserId,
      name,
      therapistToman: 0,
      assistantToman: 0,
      referrerToman: 0,
      totalToman: 0,
      servicesCount: 0,
    };
    if (role === "THERAPIST") existing.therapistToman += amount;
    else if (role === "ASSISTANT") existing.assistantToman += amount;
    else if (role === "REFERRER") existing.referrerToman += amount;
    existing.totalToman += amount;
    if (!countedIds.has(clinicUserId)) {
      existing.servicesCount += 1;
      countedIds.add(clinicUserId);
    }
    staffMap.set(clinicUserId, existing);
  }

  const recentRows: Array<{
    date: string;
    client: string;
    service: string;
    priceToman: number;
    purchaseCostToman: number;
    staffShareToman: number;
    clinicShareToman: number;
    therapist?: string;
    assistants?: string;
    referrer?: string;
  }> = [];

  for (const ps of matchingServices) {
    const servicePrice = Number(ps.finalPrice) || 0;
    const purchaseCost = Math.round(
      ps.usedConsumables.reduce(
        (sum, uc) => sum + Number(uc.quantity) * Number(uc.unitCost),
        0
      )
    );
    const sellCost = Math.round(
      ps.usedConsumables.reduce(
        (sum, uc) =>
          sum + Number(uc.quantity) * Number(uc.sellingPrice ?? uc.unitCost),
        0
      )
    );
    const productProfit = Math.max(0, sellCost - purchaseCost);

    let discountShare = 0;
    let extraChargeShare = 0;
    let creditTotalFeeAmount = 0;
    let creditClientFeeAmount = 0;
    let creditAssumedFeeShare = 0;

    if (ps.invoice) {
      const denom =
        ps.invoice.subTotalAmount > 0
          ? ps.invoice.subTotalAmount
          : Math.max(servicePrice, 1);
      const ratio = Math.min(1, servicePrice / denom);

      discountShare = Math.round((ps.invoice.discountAmount || 0) * ratio);
      extraChargeShare = Math.round(
        (ps.invoice.extraChargeAmount || 0) * ratio
      );

      for (const p of ps.invoice.payments || []) {
        if (p.paymentMethod === "CREDIT") {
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

      const creditAssumedFeeAmount = Math.max(
        0,
        creditTotalFeeAmount - creditClientFeeAmount
      );
      creditAssumedFeeShare = Math.round(creditAssumedFeeAmount * ratio);
    }

    const serviceId = ps.subService.service.id;
    const subServiceId = ps.subService.id;

    let therapistShare = 0;
    let referrerShare = 0;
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

    const assistantShares: Array<{
      id: string;
      name: string;
      share: number;
    }> = [];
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
      assistantShares.push({
        id: assistant.id,
        name: assistant.user?.fullName || assistant.jobTitle || "دستیار",
        share,
      });
    }
    const assistantShare = assistantShares.reduce((s, a) => s + a.share, 0);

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

    if (!hasAnyMatchedRule) {
      servicesWithoutMatchedRule += 1;
    }

    const totalStaffCommission = therapistShare + assistantShare + referrerShare;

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
      const netBase = Math.max(0, base);
      const clinicCreditDeduction = globalDefaults.deductCreditFeeFromClinic
        ? creditAssumedFeeShare
        : 0;
      clinicShare = Math.max(0, netBase - clinicCreditDeduction);
    } else {
      const netBase = Math.max(0, servicePrice - purchaseCost);
      const clinicCreditDeduction = shouldDeductCreditFeeFromClinic
        ? creditAssumedFeeShare
        : 0;
      clinicShare = Math.max(
        0,
        netBase - totalStaffCommission - clinicCreditDeduction
      );
    }

    totals.serviceGrandTotalToman += servicePrice;
    totals.totalPurchaseCostToman += purchaseCost;
    totals.therapistTotalToman += therapistShare;
    totals.assistantTotalToman += assistantShare;
    totals.referrerTotalToman += referrerShare;
    totals.staffGrandTotalToman += totalStaffCommission;
    totals.clinicTotalToman += clinicShare;

    const countedIds = new Set<string>();
    const therapistName =
      ps.therapist?.user?.fullName || ps.therapistNameSnapshot || undefined;
    if (ps.therapistId && therapistShare > 0) {
      addStaffShare(
        ps.therapistId,
        therapistName || "درمانگر",
        "THERAPIST",
        therapistShare,
        countedIds
      );
    }
    for (const a of assistantShares) {
      if (a.share > 0) {
        addStaffShare(a.id, a.name, "ASSISTANT", a.share, countedIds);
      }
    }
    const referrerName =
      ps.referrer?.user?.fullName || ps.referrer?.jobTitle || undefined;
    if (ps.referrerId && referrerShare > 0) {
      addStaffShare(
        ps.referrerId,
        referrerName || "معرف",
        "REFERRER",
        referrerShare,
        countedIds
      );
    }

    if (recentRows.length < 10) {
      let rowStaffShare = totalStaffCommission;
      if (matchedStaffId) {
        rowStaffShare =
          (ps.therapistId === matchedStaffId &&
          (roleFilter === "ALL" || roleFilter === "THERAPIST")
            ? therapistShare
            : 0) +
          (roleFilter === "ALL" || roleFilter === "ASSISTANT"
            ? assistantShares
                .filter((a) => a.id === matchedStaffId)
                .reduce((s, a) => s + a.share, 0)
            : 0) +
          (ps.referrerId === matchedStaffId &&
          (roleFilter === "ALL" || roleFilter === "REFERRER")
            ? referrerShare
            : 0);
      } else if (roleFilter === "THERAPIST") {
        rowStaffShare = therapistShare;
      } else if (roleFilter === "ASSISTANT") {
        rowStaffShare = assistantShare;
      } else if (roleFilter === "REFERRER") {
        rowStaffShare = referrerShare;
      }

      recentRows.push({
        date: formatDate(ps.performedAt, "yyyy/MM/dd", {
          calendarType: "shamsi",
        }),
        client: ps.client?.fullName || ps.client?.user?.fullName || "بدون نام",
        service: `${ps.subService.service.title} - ${ps.subService.title}`,
        priceToman: servicePrice,
        purchaseCostToman: purchaseCost,
        staffShareToman: rowStaffShare,
        clinicShareToman: clinicShare,
        therapist: therapistName,
        assistants:
          assistantShares.length > 0
            ? assistantShares.map((a) => a.name).join("، ")
            : undefined,
        referrer: referrerName,
      });
    }
  }

  const byStaff = Array.from(staffMap.values())
    .sort((a, b) => b.totalToman - a.totalToman)
    .slice(0, 20)
    .map((s) => ({
      name: s.name,
      servicesCount: s.servicesCount,
      ...(s.therapistToman > 0 ? { therapistToman: s.therapistToman } : {}),
      ...(s.assistantToman > 0 ? { assistantToman: s.assistantToman } : {}),
      ...(s.referrerToman > 0 ? { referrerToman: s.referrerToman } : {}),
      totalToman: s.totalToman,
    }));

  const selectedStaffSummary = matchedStaffId
    ? byStaff[0] ?? {
        name: matchedStaffName || "پرسنل",
        servicesCount: matchingServices.length,
        totalToman: 0,
      }
    : undefined;

  return {
    data: {
      filters: {
        daysBack: fromParsed || toParsed ? undefined : daysBack,
        fromJalali: fromParsed?.jalali,
        toJalali: toParsed?.jalali,
        staff: matchedStaffName,
        role: roleFilter !== "ALL" ? roleFilter : undefined,
        service: matchedServiceLabel,
      },
      totals,
      ...(selectedStaffSummary ? { selectedStaffSummary } : {}),
      byStaff,
      ...(servicesWithoutMatchedRule > 0
        ? {
            servicesWithoutMatchedRule,
            note:
              byStaff.length === 0 && matchingServices.length > 0
                ? "در این بازه خدماتی ثبت شده اما قانون کمیسیون فعالی منطبق با این پرسنل/خدمات تعریف نشده است."
                : undefined,
          }
        : {}),
      recentRows,
    },
  };
}
