// app/admin-dashboard/(dashboard)/clinics/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { ClinicWalletCategory } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";
import {
  normalizeIranPhone,
  isValidIranPhone,
} from "@/lib/localization/iranian-mobile";
import { ensureDefaultPlatformModules } from "@/lib/clinic-permissions";
import {
  adjustClinicWallet,
  chargeClinicWallet,
  roundToman,
} from "@/lib/domain/billing/clinic-wallet";
import type {
  ClinicModuleKey,
  ClinicModulesState,
} from "@/components/admin-dashboard/clinics/clinic-profile/types";

const UI_TO_PLATFORM_MODULE_KEY: Partial<Record<ClinicModuleKey, string>> = {
  sms: "sms_panel",
  dataExport: "data_export",
  commission: "commission",
  socialAssistant: "ai_assistant",
  voiceAssistant: "voice_entry",
  smartMultiBooking: "smart_multi_booking",
};

async function requireSuperAdmin() {
  const admin = await getCurrentSuperAdmin();
  if (!admin) {
    throw new Error("دسترسی سوپرادمین تایید نشد یا نشست منقضی شده است.");
  }
  return admin;
}

async function generateNextClinicId(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
): Promise<string> {
  const existing = await tx.clinic.findMany({
    select: { id: true },
  });

  let maxNum = 100;
  for (const row of existing) {
    const match = row.id.match(/(\d+)$/);
    if (match) {
      const parsed = Number(match[1]);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  return `CLN-${maxNum + 1}`;
}

async function getClinicConfigObject(
  clinicId: string
): Promise<Record<string, unknown>> {
  const clinic = await prisma.clinic.findUnique({
    where: { id: clinicId },
    select: { fileCompletenessConfig: true },
  });
  if (
    clinic?.fileCompletenessConfig &&
    typeof clinic.fileCompletenessConfig === "object"
  ) {
    return { ...(clinic.fileCompletenessConfig as Record<string, unknown>) };
  }
  return {};
}

export async function createClinicByAdminAction(input: {
  name: string;
  subdomain: string;
  ownerName: string;
  ownerPhone: string;
  province?: string;
  city?: string;
  planId?: string | null;
  durationDays?: number;
  initialSmsBalance?: number;
}) {
  try {
    await requireSuperAdmin();

    const name = input.name?.trim();
    const subdomain = input.subdomain
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
    const ownerName = input.ownerName?.trim();
    const cleanPhone = normalizeIranPhone(input.ownerPhone || "");

    if (!name || !subdomain) {
      return {
        success: false,
        error: "نام مرکز و ساب‌دامین انگلیسی الزامی است.",
      };
    }
    if (!ownerName || !cleanPhone || !isValidIranPhone(cleanPhone)) {
      return {
        success: false,
        error: "نام مدیر و شماره موبایل معتبر الزامی است.",
      };
    }

    const existingSubdomain = await prisma.clinic.findUnique({
      where: { subdomain },
      select: { id: true },
    });
    if (existingSubdomain) {
      return {
        success: false,
        error: "این ساب‌دامین قبلاً ثبت شده است.",
      };
    }

    const days = Math.max(1, Number(input.durationDays) || 30);
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const smsBalance = Math.max(0, Number(input.initialSmsBalance) || 50);

    const createdClinic = await prisma.$transaction(async (tx) => {
      const nextClinicId = await generateNextClinicId(tx);

      // پشتیبانی از چندشعبه: اگر شماره مدیر قبلاً وجود داشته باشد، به همان User وصل می‌شود
      const existingUser = await tx.user.findUnique({
        where: { phone: cleanPhone },
        select: { id: true, fullName: true },
      });

      const user = existingUser
        ? existingUser.fullName
          ? existingUser
          : await tx.user.update({
              where: { id: existingUser.id },
              data: { fullName: ownerName },
              select: { id: true, fullName: true },
            })
        : await tx.user.create({
            data: { phone: cleanPhone, fullName: ownerName },
            select: { id: true, fullName: true },
          });

      const clinic = await tx.clinic.create({
        data: {
          id: nextClinicId,
          name,
          subdomain,
          province: input.province?.trim() || null,
          city: input.city?.trim() || null,
          activePlanId: input.planId || null,
          planExpiresAt: expiresAt,
          smsBalance,
          smsSetting: {
            create: {},
          },
        },
      });

      const ownerRole = await tx.clinicRole.create({
        data: {
          clinicId: clinic.id,
          name: "مدیر کلینیک",
          permissions: [],
        },
      });

      await tx.clinicUser.create({
        data: {
          userId: user.id,
          clinicId: clinic.id,
          roleId: ownerRole.id,
          jobTitle: "مدیر کلینیک",
          isOwner: true,
          isActive: true,
          canLogin: true,
          hasAllServicesAccess: true,
        },
      });

      return clinic;
    });

    revalidatePath("/admin-dashboard");
    revalidatePath("/admin-dashboard/clinics");
    return { success: true, clinicId: createdClinic.id };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ثبت مرکز جدید.",
    };
  }
}

export async function saveClinicInfoAction(input: {
  clinicId: string;
  name: string;
  managerName?: string;
  landlinePhone?: string | null;
  secondaryPhone?: string | null;
  postalCode?: string | null;
  medicalCouncilCode?: string | null;
  province?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  socials?: Record<string, unknown> | object;
}) {
  try {
    await requireSuperAdmin();

    const clinic = await prisma.clinic.findUnique({
      where: { id: input.clinicId },
      include: {
        users: {
          where: { isOwner: true, deletedAt: null },
          take: 1,
        },
      },
    });
    if (!clinic) {
      return { success: false, error: "کلینیک مورد نظر یافت نشد." };
    }

    const prevConfig = await getClinicConfigObject(clinic.id);
    const nextConfig = {
      ...prevConfig,
      adminSocialChannels: input.socials ?? prevConfig.adminSocialChannels ?? {},
    };

    const socialsObj =
      input.socials && typeof input.socials === "object"
        ? (input.socials as { instagram?: { handle?: string } })
        : undefined;

    await prisma.$transaction(async (tx) => {
      await tx.clinic.update({
        where: { id: clinic.id },
        data: {
          name: input.name?.trim() || clinic.name,
          landlinePhone:
            input.landlinePhone !== undefined
              ? input.landlinePhone?.trim() || null
              : clinic.landlinePhone,
          secondaryPhone:
            input.secondaryPhone !== undefined
              ? input.secondaryPhone?.trim() || null
              : clinic.secondaryPhone,
          postalCode:
            input.postalCode !== undefined
              ? input.postalCode?.trim() || null
              : clinic.postalCode,
          medicalCouncilCode:
            input.medicalCouncilCode !== undefined
              ? input.medicalCouncilCode?.trim() || null
              : clinic.medicalCouncilCode,
          province:
            input.province !== undefined
              ? input.province || null
              : clinic.province,
          city: input.city !== undefined ? input.city || null : clinic.city,
          address:
            input.address !== undefined
              ? input.address?.trim() || null
              : clinic.address,
          website:
            input.website !== undefined
              ? input.website?.trim() || null
              : clinic.website,
          instagram:
            socialsObj?.instagram?.handle !== undefined
              ? socialsObj.instagram.handle?.trim() || null
              : clinic.instagram,
          fileCompletenessConfig: nextConfig as never,
        },
      });

      const ownerClinicUser = clinic.users[0];
      if (ownerClinicUser && input.managerName?.trim()) {
        await tx.user.update({
          where: { id: ownerClinicUser.userId },
          data: { fullName: input.managerName.trim() },
        });
      }
    });

    revalidatePath("/admin-dashboard/clinics");
    revalidatePath(`/admin-dashboard/clinics/${clinic.id}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ذخیره اطلاعات کلینیک.",
    };
  }
}

export async function saveClinicPlanAction(input: {
  clinicId: string;
  activePlanId?: string | null;
  planExpiresAt?: string | null;
  maxStaffOverride?: number | null;
  syncPlanModules?: boolean;
}) {
  try {
    await requireSuperAdmin();

    const clinic = await prisma.clinic.findUnique({
      where: { id: input.clinicId },
    });
    if (!clinic) {
      return { success: false, error: "کلینیک مورد نظر یافت نشد." };
    }

    const nextPlanId =
      input.activePlanId !== undefined
        ? input.activePlanId || null
        : clinic.activePlanId;

    let nextExpiresAt: Date | null = clinic.planExpiresAt;
    if (input.planExpiresAt !== undefined) {
      if (!input.planExpiresAt) {
        nextExpiresAt = null;
      } else {
        const parsedDate = new Date(input.planExpiresAt);
        if (!Number.isNaN(parsedDate.getTime())) {
          nextExpiresAt = parsedDate;
        }
      }
    }

    const nextStaffOverride =
      input.maxStaffOverride === undefined
        ? clinic.maxStaffOverride
        : input.maxStaffOverride === null
        ? null
        : Math.max(0, Number(input.maxStaffOverride));

    await prisma.$transaction(async (tx) => {
      await tx.clinic.update({
        where: { id: clinic.id },
        data: {
          activePlanId: nextPlanId,
          planExpiresAt: nextExpiresAt,
          maxStaffOverride: nextStaffOverride,
        },
      });

      if (input.syncPlanModules && nextPlanId) {
        const selectedPlan = await tx.plan.findUnique({
          where: { id: nextPlanId },
          include: {
            modules: {
              include: { module: true },
            },
          },
        });

        if (selectedPlan) {
          await tx.clinicModuleAccess.updateMany({
            where: { clinicId: clinic.id, source: "PLAN" },
            data: { isEnabled: false },
          });

          for (const pm of selectedPlan.modules) {
            if (!pm.module.isActive) continue;
            await tx.clinicModuleAccess.upsert({
              where: {
                clinicId_moduleId: {
                  clinicId: clinic.id,
                  moduleId: pm.moduleId,
                },
              },
              update: {
                isEnabled: true,
                source: "PLAN",
                expiresAt: nextExpiresAt,
              },
              create: {
                clinicId: clinic.id,
                moduleId: pm.moduleId,
                isEnabled: true,
                source: "PLAN",
                expiresAt: nextExpiresAt,
              },
            });
          }
        }
      }
    });

    revalidatePath("/admin-dashboard/clinics");
    revalidatePath(`/admin-dashboard/clinics/${clinic.id}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات پلن.",
    };
  }
}

export async function saveClinicModulesAction(input: {
  clinicId: string;
  modules: ClinicModulesState;
}) {
  try {
    await requireSuperAdmin();
    await ensureDefaultPlatformModules();

    const clinic = await prisma.clinic.findUnique({
      where: { id: input.clinicId },
    });
    if (!clinic) {
      return { success: false, error: "کلینیک مورد نظر یافت نشد." };
    }

    const prevConfig = await getClinicConfigObject(clinic.id);
    const nextConfig = {
      ...prevConfig,
      activeModules: input.modules,
    };

    const platformKeys = Object.values(UI_TO_PLATFORM_MODULE_KEY).filter(
      (k): k is string => Boolean(k)
    );
    const platformModules = await prisma.platformModule.findMany({
      where: { key: { in: platformKeys } },
      select: { id: true, key: true },
    });
    const moduleIdByKey = new Map(platformModules.map((m) => [m.key, m.id]));

    await prisma.$transaction(async (tx) => {
      await tx.clinic.update({
        where: { id: clinic.id },
        data: {
          fileCompletenessConfig: nextConfig as never,
        },
      });

      for (const [uiKey, platformKey] of Object.entries(
        UI_TO_PLATFORM_MODULE_KEY
      )) {
        if (!platformKey) continue;
        const moduleId = moduleIdByKey.get(platformKey);
        if (!moduleId) continue;

        const isEnabled = Boolean(input.modules[uiKey as ClinicModuleKey]);

        await tx.clinicModuleAccess.upsert({
          where: {
            clinicId_moduleId: {
              clinicId: clinic.id,
              moduleId,
            },
          },
          update: {
            isEnabled,
            source: "MANUAL",
            expiresAt: null,
          },
          create: {
            clinicId: clinic.id,
            moduleId,
            isEnabled,
            source: "MANUAL",
            expiresAt: null,
          },
        });
      }
    });

    revalidatePath("/admin-dashboard/clinics");
    revalidatePath(`/admin-dashboard/clinics/${clinic.id}`);
    revalidatePath("/clinic-dashboard/percase-commission");
    revalidatePath("/clinic-dashboard/percase-commission/transactions");
    revalidatePath("/clinic-dashboard/settings/appointments/online-booking");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره ماژول‌ها.",
    };
  }
}

/**
 * شارژ یا اصلاح دستی (افزایش/کاهش) کیف پول واحد کلینیک توسط سوپرادمین
 */
export async function adjustClinicWalletByAdminAction(input: {
  clinicId: string;
  operation: "CHARGE" | "DEDUCT";
  amount: number;
  category: ClinicWalletCategory;
  title: string;
  description?: string;
}) {
  try {
    const admin = await requireSuperAdmin();

    const clinic = await prisma.clinic.findUnique({
      where: { id: input.clinicId },
      select: { id: true, name: true },
    });
    if (!clinic) {
      return { success: false, error: "کلینیک مورد نظر یافت نشد." };
    }

    const cleanAmount = roundToman(Math.abs(Number(input.amount) || 0));
    if (cleanAmount <= 0) {
      return { success: false, error: "مبلغ واردشده باید بزرگ‌تر از صفر باشد." };
    }

    const cleanTitle =
      input.title?.trim() ||
      (input.operation === "CHARGE"
        ? "شارژ دستی کیف پول توسط مدیرکل"
        : "کسر / اصلاح دستی کیف پول توسط مدیرکل");

    const allowedCategories = new Set<string>(Object.values(ClinicWalletCategory));
    const safeCategory = allowedCategories.has(input.category)
      ? input.category
      : ClinicWalletCategory.OTHER;

    const result =
      input.operation === "CHARGE"
        ? await chargeClinicWallet({
            clinicId: clinic.id,
            amount: cleanAmount,
            category: safeCategory,
            title: cleanTitle,
            description: input.description?.trim() || undefined,
            createdByUserId: admin.userId,
          })
        : await adjustClinicWallet({
            clinicId: clinic.id,
            deltaAmount: -cleanAmount,
            category: safeCategory,
            title: cleanTitle,
            description: input.description?.trim() || undefined,
            createdByUserId: admin.userId,
          });

    revalidatePath("/admin-dashboard/clinics");
    revalidatePath(`/admin-dashboard/clinics/${clinic.id}`);
    revalidatePath("/admin-dashboard/ai-models");
    revalidatePath("/clinic-dashboard/ai-assistant");

    return {
      success: true,
      balanceAfter: result.balanceAfter,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ثبت تراکنش کیف پول کلینیک.",
    };
  }
}
