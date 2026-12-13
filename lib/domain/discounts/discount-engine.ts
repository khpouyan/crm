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
  errors: string[]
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
  const errors: string[] = []

  if (!rule.isActive) {
    errors.push("این کد تخفیف غیرفعال است.")
  }

  if (now < rule.validFrom) {
    errors.push("زمان شروع اعتبار این کد تخفیف هنوز فرا نرسیده است.")
  }

  if (now > rule.validTo) {
    errors.push("مهلت اعتبار این کد تخفیف به پایان رسیده است.")
  }

  if (rule.maxUsageCount !== null && rule.usedCount >= rule.maxUsageCount) {
    errors.push("ظرفیت کل استفاده از این کد تخفیف تکمیل شده است.")
  }

  if (rule.maxUsagePerClient !== null && clientUsageCount >= rule.maxUsagePerClient) {
    errors.push("این مراجع به حداکثر تعداد مجاز از این کد تخفیف استفاده کرده است.")
  }

  if (rule.clientIds.length > 0 && !rule.clientIds.includes(clientId)) {
    errors.push("این کد تخفیف برای مراجع انتخاب‌شده مجاز نیست.")
  }

  if (rule.minInvoiceAmount > 0 && invoiceSubTotal < rule.minInvoiceAmount) {
    errors.push(
      `حداقل مبلغ فاکتور برای این کد تخفیف ${rule.minInvoiceAmount.toLocaleString("fa-IR")} تومان است.`
    )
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
    const reasons: string[] = []
    if (hasServiceFilter) reasons.push("سرویس/زیرسرویس")
    if (hasStaffFilter) reasons.push("پرسنل ارائه‌دهنده")
    if (rule.minServicePrice !== null || rule.maxServicePrice !== null) {
      reasons.push("بازه قیمت سرویس")
    }
    if (rule.serviceDateFrom || rule.serviceDateTo) {
      reasons.push("بازه تاریخ انجام سرویس")
    }
    errors.push(
      reasons.length > 0
        ? `هیچ‌یک از سرویس‌های فاکتور با شرایط کد تخفیف (${reasons.join("، ")}) مطابقت ندارند.`
        : "هیچ‌یک از سرویس‌های این فاکتور مشمول شرایط کد تخفیف نیستند."
    )
  } else {
    if (rule.minServiceCount !== null && eligibleLines.length < rule.minServiceCount) {
      errors.push(
        `حداقل ${rule.minServiceCount.toLocaleString("fa-IR")} سرویس مشمول برای اعمال این کد لازم است.`
      )
    }

    if (rule.maxServiceCount !== null && eligibleLines.length > rule.maxServiceCount) {
      errors.push(
        `این کد تخفیف حداکثر روی ${rule.maxServiceCount.toLocaleString("fa-IR")} سرویس قابل اعمال است.`
      )
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      error: errors.join(" | "),
      errors,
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

  if (finalDiscount <= 0) {
    const zeroErr = "مبلغ تخفیف محاسبه‌شده برای این فاکتور صفر است."
    return {
      valid: false,
      error: zeroErr,
      errors: [zeroErr],
      discountAmount: 0,
      eligibleSubtotal,
      eligibleCount: eligibleLines.length,
    }
  }

  return {
    valid: true,
    errors: [],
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
  errors: string[]
}

/**
 * بهترین قانون کش‌بک فعال را برای سرویس‌های فاکتور محاسبه می‌کند.
 * در صورت عدم اعمال، دلایل دقیق عدم اعمال کش‌بک را در errors برمی‌گرداند.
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
  const blockedReasons = new Set<string>()

  for (const rule of rules) {
    if (!rule.isActive) continue
    if (now < rule.validFrom || now > rule.validTo) continue

    const hasFilter = rule.serviceIds.length > 0 || rule.subServiceIds.length > 0
    const eligibleLines = hasFilter
      ? lines.filter(
          (l) =>
            rule.serviceIds.includes(l.serviceId) ||
            rule.subServiceIds.includes(l.subServiceId)
        )
      : lines

    if (eligibleLines.length === 0) continue

    if (hasAppliedDiscountCode && !clinicAllowCombine && !rule.allowWithDiscountCode) {
      blockedReasons.add(
        `کش‌بک «${rule.title}» به دلیل استفاده همزمان از کد تخفیف غیرفعال شد.`
      )
      continue
    }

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
    errors: bestAmount > 0 ? [] : Array.from(blockedReasons),
  }
}
