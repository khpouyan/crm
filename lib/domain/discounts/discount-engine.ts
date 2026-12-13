export interface DiscountEvaluationLine {
  serviceId: string
  subServiceId: string
  finalPrice: number
  therapistId?: string | null
  performedAt?: Date
}

export interface DiscountCodeRuleInput {
  id: string
  code: string
  title: string
  type: "PERCENT" | "FIXED_AMOUNT"
  value: number
  minDiscountAmount: number | null
  maxDiscountAmount: number | null
  validFrom: Date
  validTo: Date
  serviceDateFrom: Date | null
  serviceDateTo: Date | null
  minInvoiceAmount: number
  maxUsageCount: number | null
  maxUsagePerClient: number | null
  usedCount: number
  minServicePrice: number | null
  maxServicePrice: number | null
  minServiceCount: number | null
  maxServiceCount: number | null
  allowWithCashback: boolean
  isActive: boolean
  serviceIds: string[]
  subServiceIds: string[]
  clientIds: string[]
  staffIds: string[]
}

export interface DiscountEvaluationResult {
  valid: boolean
  error?: string
  discountAmount: number
  eligibleSubtotal: number
  eligibleCount: number
}

export function evaluateDiscountCode(params: {
  rule: DiscountCodeRuleInput
  clientId: string
  clientUsageCount: number
  invoiceSubTotal: number
  lines: DiscountEvaluationLine[]
  now?: Date
}): DiscountEvaluationResult {
  const { rule, clientId, clientUsageCount, invoiceSubTotal, lines } = params
  const now = params.now ?? new Date()

  if (!rule.isActive) {
    return { valid: false, error: "این کد تخفیف غیرفعال است.", discountAmount: 0, eligibleSubtotal: 0, eligibleCount: 0 }
  }

  if (now < rule.validFrom) {
    return { valid: false, error: "زمان شروع اعتبار این کد تخفیف هنوز فرا نرسیده است.", discountAmount: 0, eligibleSubtotal: 0, eligibleCount: 0 }
  }

  if (now > rule.validTo) {
    return { valid: false, error: "مهلت اعتبار این کد تخفیف به پایان رسیده است.", discountAmount: 0, eligibleSubtotal: 0, eligibleCount: 0 }
  }

  if (rule.maxUsageCount !== null && rule.usedCount >= rule.maxUsageCount) {
    return { valid: false, error: "ظرفیت کل استفاده از این کد تخفیف تکمیل شده است.", discountAmount: 0, eligibleSubtotal: 0, eligibleCount: 0 }
  }

  if (rule.maxUsagePerClient !== null && clientUsageCount >= rule.maxUsagePerClient) {
    return { valid: false, error: "این مراجع به حداکثر تعداد مجاز از این کد تخفیف استفاده کرده است.", discountAmount: 0, eligibleSubtotal: 0, eligibleCount: 0 }
  }

  if (rule.clientIds.length > 0 && !rule.clientIds.includes(clientId)) {
    return { valid: false, error: "این کد تخفیف برای مراجع انتخاب‌شده مجاز نیست.", discountAmount: 0, eligibleSubtotal: 0, eligibleCount: 0 }
  }

  if (rule.minInvoiceAmount > 0 && invoiceSubTotal < rule.minInvoiceAmount) {
    return {
      valid: false,
      error: `حداقل مبلغ فاکتور برای این کد تخفیف ${rule.minInvoiceAmount.toLocaleString("fa-IR")} تومان است.`,
      discountAmount: 0,
      eligibleSubtotal: 0,
      eligibleCount: 0,
    }
  }

  const hasServiceFilter = rule.serviceIds.length > 0 || rule.subServiceIds.length > 0
  const hasStaffFilter = rule.staffIds.length > 0

  const eligibleLines = lines.filter((line) => {
    if (hasServiceFilter) {
      const matchService = rule.serviceIds.includes(line.serviceId)
      const matchSub = rule.subServiceIds.includes(line.subServiceId)
      if (!matchService && !matchSub) return false
    }

    if (hasStaffFilter) {
      if (!line.therapistId || !rule.staffIds.includes(line.therapistId)) {
        return false
      }
    }

    if (rule.minServicePrice !== null && line.finalPrice < rule.minServicePrice) {
      return false
    }

    if (rule.maxServicePrice !== null && line.finalPrice > rule.maxServicePrice) {
      return false
    }

    if (line.performedAt) {
      if (rule.serviceDateFrom && line.performedAt < rule.serviceDateFrom) return false
      if (rule.serviceDateTo && line.performedAt > rule.serviceDateTo) return false
    }

    return true
  })

  if (eligibleLines.length === 0) {
    return {
      valid: false,
      error: "هیچ‌یک از سرویس‌های این فاکتور مشمول شرایط کد تخفیف نیستند.",
      discountAmount: 0,
      eligibleSubtotal: 0,
      eligibleCount: 0,
    }
  }

  if (rule.minServiceCount !== null && eligibleLines.length < rule.minServiceCount) {
    return {
      valid: false,
      error: `حداقل ${rule.minServiceCount.toLocaleString("fa-IR")} سرویس مشمول برای اعمال این کد لازم است.`,
      discountAmount: 0,
      eligibleSubtotal: 0,
      eligibleCount: eligibleLines.length,
    }
  }

  if (rule.maxServiceCount !== null && eligibleLines.length > rule.maxServiceCount) {
    return {
      valid: false,
      error: `این کد تخفیف حداکثر روی ${rule.maxServiceCount.toLocaleString("fa-IR")} سرویس قابل اعمال است.`,
      discountAmount: 0,
      eligibleSubtotal: 0,
      eligibleCount: eligibleLines.length,
    }
  }

  const eligibleSubtotal = eligibleLines.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.finalPrice)),
    0
  )

  let rawDiscount =
    rule.type === "PERCENT"
      ? Math.round((eligibleSubtotal * rule.value) / 100)
      : Math.round(rule.value)

  if (rule.minDiscountAmount !== null && rule.minDiscountAmount > 0 && rawDiscount < rule.minDiscountAmount) {
    rawDiscount = rule.minDiscountAmount
  }

  if (rule.maxDiscountAmount !== null && rule.maxDiscountAmount > 0 && rawDiscount > rule.maxDiscountAmount) {
    rawDiscount = rule.maxDiscountAmount
  }

  const finalDiscount = Math.max(0, Math.min(rawDiscount, eligibleSubtotal))

  return {
    valid: true,
    discountAmount: finalDiscount,
    eligibleSubtotal,
    eligibleCount: eligibleLines.length,
  }
}

export interface CashbackRuleInput {
  id: string
  title: string
  type: "PERCENT" | "FIXED_AMOUNT"
  value: number
  maxCashbackAmount: number | null
  validFrom: Date
  validTo: Date
  allowWithDiscountCode: boolean
  isActive: boolean
  serviceIds: string[]
  subServiceIds: string[]
}

export interface CashbackCalculationResult {
  totalCashback: number
  matchedRuleId: string | null
  matchedRuleTitle: string | null
}

/**
 * بهترین قانون کش‌بک فعال را برای سرویس‌های فاکتور محاسبه می‌کند.
 * در صورت استفاده از کد تخفیف، تنها زمانی کش‌بک اعمال می‌شود که تنظیم کلینیک یا قانون اجازه تجمیع بدهد.
 */
export function calculateInvoiceCashback(params: {
  rules: CashbackRuleInput[]
  lines: DiscountEvaluationLine[]
  hasAppliedDiscountCode: boolean
  clinicAllowCombine: boolean
  now?: Date
}): CashbackCalculationResult {
  const { rules, lines, hasAppliedDiscountCode, clinicAllowCombine } = params
  const now = params.now ?? new Date()

  let bestAmount = 0
  let bestRuleId: string | null = null
  let bestRuleTitle: string | null = null

  for (const rule of rules) {
    if (!rule.isActive) continue
    if (now < rule.validFrom || now > rule.validTo) continue
    if (hasAppliedDiscountCode && !clinicAllowCombine && !rule.allowWithDiscountCode) {
      continue
    }

    const hasFilter = rule.serviceIds.length > 0 || rule.subServiceIds.length > 0
    const eligibleLines = hasFilter
      ? lines.filter(
          (l) =>
            rule.serviceIds.includes(l.serviceId) ||
            rule.subServiceIds.includes(l.subServiceId)
        )
      : lines

    if (eligibleLines.length === 0) continue

    const eligibleSum = eligibleLines.reduce(
      (sum, l) => sum + Math.max(0, Math.round(l.finalPrice)),
      0
    )

    let amount =
      rule.type === "PERCENT"
        ? Math.round((eligibleSum * rule.value) / 100)
        : Math.round(rule.value)

    if (rule.maxCashbackAmount !== null && rule.maxCashbackAmount > 0) {
      amount = Math.min(amount, rule.maxCashbackAmount)
    }

    if (amount > bestAmount) {
      bestAmount = amount
      bestRuleId = rule.id
      bestRuleTitle = rule.title
    }
  }

  return {
    totalCashback: Math.max(0, bestAmount),
    matchedRuleId: bestRuleId,
    matchedRuleTitle: bestRuleTitle,
  }
}
