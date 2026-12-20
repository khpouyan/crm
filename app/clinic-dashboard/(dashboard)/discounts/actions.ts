"use server"

import { revalidatePath } from "next/cache"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/core/prisma"
import { getCurrentClinicContext } from "@/lib/auth/session"
import { hasPermission } from "@/lib/permissions"
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits"
import { toPersianDigits } from "@/lib/localization/persian-date"
import { dispatchBulkClientNotifications } from "@/lib/integrations/notifications/dispatcher"

export interface DiscountCodePayload {
  id?: string
  code: string
  title: string
  description?: string
  type: "PERCENT" | "FIXED_AMOUNT"
  value: number
  minDiscountAmount?: number | null
  maxDiscountAmount?: number | null
  validFrom: string
  validTo: string
  serviceDateFrom?: string | null
  serviceDateTo?: string | null
  minInvoiceAmount?: number
  maxUsageCount?: number | null
  maxUsagePerClient?: number | null
  minServicePrice?: number | null
  maxServicePrice?: number | null
  minServiceCount?: number | null
  maxServiceCount?: number | null
  allowWithCashback?: boolean
  sendSmsOnCreate?: boolean
  isActive?: boolean
  serviceIds: string[]
  subServiceIds: string[]
  clientIds: string[]
  staffIds: string[]
}

export interface CashbackRulePayload {
  id?: string
  title: string
  description?: string
  type: "PERCENT" | "FIXED_AMOUNT"
  value: number
  maxCashbackAmount?: number | null
  validFrom: string
  validTo: string
  allowWithDiscountCode?: boolean
  isActive?: boolean
  serviceIds: string[]
  subServiceIds: string[]
}

function parseOptionalInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null
  const num = Number(normalizePersianDigits(String(val)))
  if (!Number.isFinite(num) || num <= 0) return null
  return Math.round(num)
}

function parseDateOrNull(iso?: string | null): Date | null {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

async function assertDiscountsAccess() {
  const ctx = await getCurrentClinicContext()
  if (!ctx) {
    throw new Error("نشست کاربری معتبر نیست.")
  }
  if (!ctx.clinicUser.isOwner && !hasPermission(ctx.clinicUser, "other.discounts")) {
    throw new Error("شما دسترسی به بخش تخفیف‌ها و جایزه‌ها را ندارید.")
  }
  return ctx
}

export async function saveDiscountCodeAction(payload: DiscountCodePayload) {
  try {
    const ctx = await assertDiscountsAccess()

    const title = payload.title.trim()
    const code = normalizePersianDigits(payload.code).trim().toUpperCase()

    if (!title) return { success: false, error: "عنوان تخفیف الزامی است." }
    if (!code) return { success: false, error: "کد تخفیف الزامی است." }

    const validFrom = parseDateOrNull(payload.validFrom)
    const validTo = parseDateOrNull(payload.validTo)
    if (!validFrom || !validTo) {
      return { success: false, error: "تاریخ شروع و پایان اعتبار تخفیف الزامی است." }
    }
    if (validTo < validFrom) {
      return { success: false, error: "تاریخ پایان اعتبار نمی‌تواند قبل از تاریخ شروع باشد." }
    }

    const value = Number(normalizePersianDigits(String(payload.value))) || 0
    if (value <= 0) {
      return { success: false, error: "مقدار تخفیف باید بیشتر از صفر باشد." }
    }
    if (payload.type === "PERCENT" && value > 100) {
      return { success: false, error: "درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد." }
    }

    const serviceDateFrom = parseDateOrNull(payload.serviceDateFrom)
    const serviceDateTo = parseDateOrNull(payload.serviceDateTo)
    if (serviceDateFrom && serviceDateTo && serviceDateTo < serviceDateFrom) {
      return { success: false, error: "تاریخ پایان بازه سرویس نمی‌تواند قبل از شروع آن باشد." }
    }

    const data = {
      code,
      title,
      description: payload.description?.trim() || null,
      type: payload.type,
      value,
      minDiscountAmount: parseOptionalInt(payload.minDiscountAmount),
      maxDiscountAmount: parseOptionalInt(payload.maxDiscountAmount),
      validFrom,
      validTo,
      serviceDateFrom,
      serviceDateTo,
      minInvoiceAmount: Math.max(0, parseOptionalInt(payload.minInvoiceAmount) ?? 0),
      maxUsageCount: parseOptionalInt(payload.maxUsageCount),
      maxUsagePerClient: parseOptionalInt(payload.maxUsagePerClient),
      minServicePrice: parseOptionalInt(payload.minServicePrice),
      maxServicePrice: parseOptionalInt(payload.maxServicePrice),
      minServiceCount: parseOptionalInt(payload.minServiceCount),
      maxServiceCount: parseOptionalInt(payload.maxServiceCount),
      allowWithCashback: Boolean(payload.allowWithCashback),
      sendSmsOnCreate: Boolean(payload.sendSmsOnCreate),
      isActive: payload.isActive ?? true,
    }

    if (payload.id) {
      const existing = await prisma.discountCode.findFirst({
        where: { id: payload.id, clinicId: ctx.clinicId },
        select: { id: true },
      })
      if (!existing) {
        return { success: false, error: "کد تخفیف مورد نظر یافت نشد." }
      }

      await prisma.discountCode.update({
        where: { id: existing.id },
        data: {
          ...data,
          services: { set: payload.serviceIds.map((id) => ({ id })) },
          subServices: { set: payload.subServiceIds.map((id) => ({ id })) },
          clients: { set: payload.clientIds.map((id) => ({ id })) },
          staffs: { set: payload.staffIds.map((id) => ({ id })) },
        },
      })
    } else {
      await prisma.discountCode.create({
        data: {
          ...data,
          clinicId: ctx.clinicId,
          services: { connect: payload.serviceIds.map((id) => ({ id })) },
          subServices: { connect: payload.subServiceIds.map((id) => ({ id })) },
          clients: { connect: payload.clientIds.map((id) => ({ id })) },
          staffs: { connect: payload.staffIds.map((id) => ({ id })) },
        },
      })

      if (data.isActive) {
        const valueLabel =
          data.type === "PERCENT"
            ? `${toPersianDigits(String(data.value))}٪`
            : `${toPersianDigits(data.value.toLocaleString("en-US"))} تومان`

        const isExclusive = payload.clientIds.length > 0
        const targetClients = await prisma.client.findMany({
          where: isExclusive
            ? { clinicId: ctx.clinicId, id: { in: payload.clientIds } }
            : { clinicId: ctx.clinicId },
          select: { id: true, userId: true },
          take: isExclusive ? undefined : 500,
        })

        if (targetClients.length > 0) {
          await dispatchBulkClientNotifications({
            clinicId: ctx.clinicId,
            recipients: targetClients.map((c) => ({
              userId: c.userId,
              clientId: c.id,
            })),
            type: "REWARD",
            eventKey: "discountAndOffers",
            title: isExclusive
              ? `کد تخفیف اختصاصی از ${ctx.clinic.name}`
              : `آفر جدید در ${ctx.clinic.name}`,
            body: `${data.title} (${valueLabel} تخفیف) — کد: ${data.code}`,
            url: `/dashboard/clinics/${ctx.clinicId}?tab=offers`,
            metadata: { discountCode: data.code, isExclusive },
          })
        }
      }
    }

    revalidatePath("/clinic-dashboard/discounts")
    revalidatePath(`/dashboard/clinics/${ctx.clinicId}`)
    return { success: true }
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return { success: false, error: "این کد تخفیف قبلاً در کلینیک ثبت شده است." }
    }
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره کد تخفیف",
    }
  }
}

export async function toggleDiscountCodeStatusAction(id: string, isActive: boolean) {
  try {
    const ctx = await assertDiscountsAccess()
    await prisma.discountCode.updateMany({
      where: { id, clinicId: ctx.clinicId },
      data: { isActive },
    })
    revalidatePath("/clinic-dashboard/discounts")
    revalidatePath(`/dashboard/clinics/${ctx.clinicId}`)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت کد تخفیف",
    }
  }
}

export async function deleteDiscountCodeAction(id: string) {
  try {
    const ctx = await assertDiscountsAccess()
    await prisma.discountCode.deleteMany({
      where: { id, clinicId: ctx.clinicId },
    })
    revalidatePath("/clinic-dashboard/discounts")
    revalidatePath(`/dashboard/clinics/${ctx.clinicId}`)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف کد تخفیف",
    }
  }
}

export async function saveCashbackRuleAction(payload: CashbackRulePayload) {
  try {
    const ctx = await assertDiscountsAccess()

    const title = payload.title.trim()
    if (!title) return { success: false, error: "عنوان کش‌بک الزامی است." }

    const validFrom = parseDateOrNull(payload.validFrom)
    const validTo = parseDateOrNull(payload.validTo)
    if (!validFrom || !validTo) {
      return { success: false, error: "تاریخ شروع و پایان فعال بودن کش‌بک الزامی است." }
    }
    if (validTo < validFrom) {
      return { success: false, error: "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد." }
    }

    const value = Number(normalizePersianDigits(String(payload.value))) || 0
    if (value <= 0) {
      return { success: false, error: "مقدار کش‌بک باید بیشتر از صفر باشد." }
    }
    if (payload.type === "PERCENT" && value > 100) {
      return { success: false, error: "درصد کش‌بک نمی‌تواند بیشتر از ۱۰۰ باشد." }
    }

    const data = {
      title,
      description: payload.description?.trim() || null,
      type: payload.type,
      value,
      maxCashbackAmount: parseOptionalInt(payload.maxCashbackAmount),
      validFrom,
      validTo,
      allowWithDiscountCode: Boolean(payload.allowWithDiscountCode),
      isActive: payload.isActive ?? true,
    }

    if (payload.id) {
      const existing = await prisma.cashbackRule.findFirst({
        where: { id: payload.id, clinicId: ctx.clinicId },
        select: { id: true },
      })
      if (!existing) {
        return { success: false, error: "قانون کش‌بک مورد نظر یافت نشد." }
      }

      await prisma.cashbackRule.update({
        where: { id: existing.id },
        data: {
          ...data,
          services: { set: payload.serviceIds.map((id) => ({ id })) },
          subServices: { set: payload.subServiceIds.map((id) => ({ id })) },
        },
      })
    } else {
      await prisma.cashbackRule.create({
        data: {
          ...data,
          clinicId: ctx.clinicId,
          services: { connect: payload.serviceIds.map((id) => ({ id })) },
          subServices: { connect: payload.subServiceIds.map((id) => ({ id })) },
        },
      })

      if (data.isActive) {
        const valueLabel =
          data.type === "PERCENT"
            ? `${toPersianDigits(String(data.value))}٪`
            : `${toPersianDigits(data.value.toLocaleString("en-US"))} تومان`

        const targetClients = await prisma.client.findMany({
          where: { clinicId: ctx.clinicId },
          select: { id: true, userId: true },
          take: 500,
        })

        if (targetClients.length > 0) {
          await dispatchBulkClientNotifications({
            clinicId: ctx.clinicId,
            recipients: targetClients.map((c) => ({
              userId: c.userId,
              clientId: c.id,
            })),
            type: "REWARD",
            eventKey: "discountAndOffers",
            title: `جشنواره کش‌بک جدید در ${ctx.clinic.name}`,
            body: `${data.title} — ${valueLabel} شارژ هدیه کیف پول روی خدمات مشمول`,
            url: `/dashboard/clinics/${ctx.clinicId}?tab=offers`,
          })
        }
      }
    }

    revalidatePath("/clinic-dashboard/discounts")
    revalidatePath(`/dashboard/clinics/${ctx.clinicId}`)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره قانون کش‌بک",
    }
  }
}

export async function toggleCashbackRuleStatusAction(id: string, isActive: boolean) {
  try {
    const ctx = await assertDiscountsAccess()
    await prisma.cashbackRule.updateMany({
      where: { id, clinicId: ctx.clinicId },
      data: { isActive },
    })
    revalidatePath("/clinic-dashboard/discounts")
    revalidatePath(`/dashboard/clinics/${ctx.clinicId}`)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت کش‌بک",
    }
  }
}

export async function deleteCashbackRuleAction(id: string) {
  try {
    const ctx = await assertDiscountsAccess()
    await prisma.cashbackRule.deleteMany({
      where: { id, clinicId: ctx.clinicId },
    })
    revalidatePath("/clinic-dashboard/discounts")
    revalidatePath(`/dashboard/clinics/${ctx.clinicId}`)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف قانون کش‌بک",
    }
  }
}

export async function updateDiscountGlobalSettingsAction(allowCombineWithCashback: boolean) {
  try {
    const ctx = await assertDiscountsAccess()
    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { fileCompletenessConfig: true },
    })

    const currentConfig =
      clinic?.fileCompletenessConfig &&
      typeof clinic.fileCompletenessConfig === "object" &&
      !Array.isArray(clinic.fileCompletenessConfig)
        ? (clinic.fileCompletenessConfig as Record<string, unknown>)
        : {}

    await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        fileCompletenessConfig: {
          ...currentConfig,
          discountSettings: {
            allowCombineWithCashback,
          },
        } as Prisma.InputJsonValue,
      },
    })

    revalidatePath("/clinic-dashboard/discounts")
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات",
    }
  }
}
