"use server"

import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/core/prisma"
import { getCurrentClinicContext } from "@/lib/auth/session"
import { ALL_PERMISSION_KEYS, PermissionKey } from "@/lib/permissions"
import { normalizeIranPhone, isValidIranPhone } from "@/lib/localization/iranian-mobile"
import { isValidNationalId } from "@/lib/localization/national-id"
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits"
import { getClinicStaffLimit } from "@/lib/clinic-permissions"

const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/

function validateStrongPassword(password: string): string | null {
  if (!STRONG_PASSWORD_REGEX.test(password)) {
    return "رمز عبور باید حداقل ۸ کاراکتر و شامل حروف بزرگ انگلیسی، حروف کوچک انگلیسی، عدد و حداقل یک کاراکتر خاص (مثل @#$!) باشد."
  }
  return null
}

async function requireStaffManagementContext() {
  const ctx = await getCurrentClinicContext()

  if (!ctx) {
    throw new Error("نشست کاربری معتبر نیست یا دسترسی شما غیرفعال شده است.")
  }

  const { clinicUser, clinic } = ctx

  if (
    !clinicUser.isOwner &&
    !clinicUser.permissions.includes("management.settings")
  ) {
    throw new Error("شما مجوز مدیریت پرسنل و تنظیمات را ندارید.")
  }

  const staffLimitInfo = await getClinicStaffLimit(clinic.id)

  return {
    ...ctx,
    maxStaff: staffLimitInfo.maxStaff,
  }
}

export async function getStaffsPageData() {
  const { clinicId, clinic, maxStaff } = await requireStaffManagementContext()

  const [staffs, services] = await Promise.all([
    prisma.clinicUser.findMany({
      where: {
        clinicId,
        deletedAt: null,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            nationalId: true,
          },
        },
        assignedServices: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }],
    }),
    prisma.service.findMany({
      where: { clinicId },
      select: {
        id: true,
        title: true,
      },
      orderBy: { title: "asc" },
    }),
  ])

  return {
    staffs,
    services,
    maxStaff,
    clinicName: clinic.name,
  }
}

export interface UpsertStaffInput {
  clinicUserId?: string
  fullName: string
  phone: string
  nationalId?: string
  password?: string
  jobTitle: string
  personnelCode?: string
  specialty?: string
  avatarUrl?: string
  stampUrl?: string
  canLogin: boolean
  canBeTherapist: boolean
  canBeAssistant: boolean
  canBeReferrer: boolean
  hasAllServicesAccess: boolean
  assignedServiceIds: string[]
  permissions: string[]
}

export async function upsertStaff(input: UpsertStaffInput) {
  try {
    const { clinicId, maxStaff } = await requireStaffManagementContext()

    const cleanPhone = normalizeIranPhone(input.phone)
    const cleanName = input.fullName.trim()
    const cleanJobTitle = input.jobTitle.trim()
    const cleanNationalId =
      normalizePersianDigits(input.nationalId || "").replace(/\D/g, "") || null

    if (!cleanName || !cleanPhone || !cleanJobTitle) {
      return {
        success: false,
        error: "نام، شماره تماس و سمت در کلینیک الزامی است.",
      }
    }

    if (!isValidIranPhone(cleanPhone)) {
      return {
        success: false,
        error: "شماره موبایل وارد شده معتبر نیست (مثال صحیح: 09123456789).",
      }
    }

    if (cleanNationalId && !isValidNationalId(cleanNationalId)) {
      return {
        success: false,
        error: "کد ملی وارد شده معتبر نیست.",
      }
    }

    const validPermissions = input.permissions.filter((p) =>
      ALL_PERMISSION_KEYS.includes(p as PermissionKey)
    )

    if (!input.clinicUserId && validPermissions.length === 0) {
      return {
        success: false,
        error: "حداقل یک دسترسی عملیاتی برای پرسنل انتخاب کنید.",
      }
    }

    const rawPassword = input.password?.trim() || ""
    let hashedPassword: string | undefined = undefined

    if (rawPassword.length > 0) {
      const pwErr = validateStrongPassword(rawPassword)
      if (pwErr) {
        return { success: false, error: pwErr }
      }
      hashedPassword = await bcrypt.hash(rawPassword, 12)
    } else if (!input.clinicUserId && input.canLogin) {
      return {
        success: false,
        error:
          "برای پرسنل جدید با امکان ورود به پنل، تعیین رمز عبور قوی الزامی است.",
      }
    }

    await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { phone: cleanPhone },
      })

      if (cleanNationalId) {
        const natOwner = await tx.user.findUnique({
          where: { nationalId: cleanNationalId },
          select: { id: true },
        })
        if (natOwner && (!user || natOwner.id !== user.id)) {
          throw new Error(
            "این کد ملی قبلاً برای حساب کاربری دیگری در سیستم ثبت شده است."
          )
        }
      }

      if (!user) {
        user = await tx.user.create({
          data: {
            phone: cleanPhone,
            fullName: cleanName,
            nationalId: cleanNationalId,
            ...(hashedPassword ? { password: hashedPassword } : {}),
          },
        })
      } else {
        await tx.user.update({
          where: { id: user.id },
          data: {
            fullName: cleanName,
            ...(cleanNationalId !== null ? { nationalId: cleanNationalId } : {}),
            ...(hashedPassword ? { password: hashedPassword } : {}),
          },
        })
      }

      if (input.clinicUserId) {
        const existingStaff = await tx.clinicUser.findFirst({
          where: { id: input.clinicUserId, clinicId, deletedAt: null },
        })

        if (!existingStaff) {
          throw new Error("پرسنل مورد نظر یافت نشد.")
        }

        if (existingStaff.userId !== user.id) {
          const duplicate = await tx.clinicUser.findUnique({
            where: {
              userId_clinicId: { userId: user.id, clinicId },
            },
          })
          if (duplicate && !duplicate.deletedAt) {
            throw new Error(
              "این شماره تماس قبلاً برای پرسنل دیگری ثبت شده است."
            )
          }
        }

        await tx.clinicUser.update({
          where: { id: existingStaff.id },
          data: {
            userId: user.id,
            jobTitle: cleanJobTitle,
            personnelCode: input.personnelCode?.trim() || null,
            specialty: input.specialty?.trim() || null,
            avatarUrl: input.avatarUrl || existingStaff.avatarUrl,
            stampUrl: input.stampUrl || existingStaff.stampUrl,
            canLogin: existingStaff.isOwner ? true : input.canLogin,
            canBeTherapist: input.canBeTherapist,
            canBeAssistant: input.canBeAssistant,
            canBeReferrer: input.canBeReferrer,
            hasAllServicesAccess: input.hasAllServicesAccess,
            permissions: existingStaff.isOwner
              ? ALL_PERMISSION_KEYS
              : validPermissions,
            assignedServices: {
              set: input.hasAllServicesAccess
                ? []
                : input.assignedServiceIds.map((id) => ({ id })),
            },
          },
        })
      } else {
        const currentStaffCount = await tx.clinicUser.count({
          where: { clinicId, deletedAt: null },
        })

        if (currentStaffCount >= maxStaff) {
          throw new Error(
            `سقف مجاز پرسنل در پلن فعلی شما (${maxStaff} نفر) تکمیل شده است.`
          )
        }

        const existingRelation = await tx.clinicUser.findUnique({
          where: {
            userId_clinicId: { userId: user.id, clinicId },
          },
        })

        if (existingRelation) {
          if (!existingRelation.deletedAt) {
            throw new Error(
              "این شماره تماس هم‌اکنون در لیست پرسنل کلینیک وجود دارد."
            )
          }

          await tx.clinicUser.update({
            where: { id: existingRelation.id },
            data: {
              deletedAt: null,
              leftAt: null,
              isActive: true,
              jobTitle: cleanJobTitle,
              personnelCode: input.personnelCode?.trim() || null,
              specialty: input.specialty?.trim() || null,
              avatarUrl: input.avatarUrl || null,
              stampUrl: input.stampUrl || null,
              canLogin: input.canLogin,
              canBeTherapist: input.canBeTherapist,
              canBeAssistant: input.canBeAssistant,
              canBeReferrer: input.canBeReferrer,
              hasAllServicesAccess: input.hasAllServicesAccess,
              permissions: validPermissions,
              assignedServices: {
                set: input.hasAllServicesAccess
                  ? []
                  : input.assignedServiceIds.map((id) => ({ id })),
              },
            },
          })
        } else {
          await tx.clinicUser.create({
            data: {
              userId: user.id,
              clinicId,
              jobTitle: cleanJobTitle,
              personnelCode: input.personnelCode?.trim() || null,
              specialty: input.specialty?.trim() || null,
              avatarUrl: input.avatarUrl || null,
              stampUrl: input.stampUrl || null,
              canLogin: input.canLogin,
              canBeTherapist: input.canBeTherapist,
              canBeAssistant: input.canBeAssistant,
              canBeReferrer: input.canBeReferrer,
              hasAllServicesAccess: input.hasAllServicesAccess,
              permissions: validPermissions,
              assignedServices: {
                connect: input.hasAllServicesAccess
                  ? []
                  : input.assignedServiceIds.map((id) => ({ id })),
              },
            },
          })
        }
      }
    })

    revalidatePath("/clinic-dashboard/staffs")
    revalidatePath("/clinic-dashboard/calendar")
    revalidatePath("/clinic-dashboard/settings/appointments/staff-schedule")
    revalidatePath("/clinic-dashboard/settings/appointments/overview")
    return { success: true }
  } catch (error: unknown) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "خطا در ذخیره اطلاعات پرسنل",
    }
  }
}

export async function toggleStaffActive(clinicUserId: string) {
  try {
    const { clinicId } = await requireStaffManagementContext()

    const staff = await prisma.clinicUser.findFirst({
      where: { id: clinicUserId, clinicId, deletedAt: null },
    })

    if (!staff) {
      return { success: false, error: "پرسنل یافت نشد." }
    }

    if (staff.isOwner) {
      return {
        success: false,
        error: "امکان غیرفعال کردن مالک کلینیک وجود ندارد.",
      }
    }

    const nextActiveState = !staff.isActive

    await prisma.clinicUser.update({
      where: { id: staff.id },
      data: {
        isActive: nextActiveState,
        leftAt: nextActiveState ? null : new Date(),
      },
    })

    revalidatePath("/clinic-dashboard/staffs")
    revalidatePath("/clinic-dashboard/calendar")
    revalidatePath("/clinic-dashboard/settings/appointments/staff-schedule")
    return { success: true, isActive: nextActiveState }
  } catch (error: unknown) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "خطا در تغییر وضعیت پرسنل",
    }
  }
}

export async function softDeleteStaff(clinicUserId: string) {
  try {
    const { clinicId } = await requireStaffManagementContext()

    const staff = await prisma.clinicUser.findFirst({
      where: { id: clinicUserId, clinicId, deletedAt: null },
    })

    if (!staff) {
      return { success: false, error: "پرسنل یافت نشد." }
    }

    if (staff.isOwner) {
      return { success: false, error: "امکان حذف مالک کلینیک وجود ندارد." }
    }

    await prisma.clinicUser.update({
      where: { id: staff.id },
      data: {
        deletedAt: new Date(),
        leftAt: new Date(),
        isActive: false,
        canLogin: false,
      },
    })

    revalidatePath("/clinic-dashboard/staffs")
    revalidatePath("/clinic-dashboard/calendar")
    revalidatePath("/clinic-dashboard/settings/appointments/staff-schedule")
    return { success: true }
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "خطا در حذف پرسنل",
    }
  }
}
