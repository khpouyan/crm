"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";

const SETTINGS_PATH = "/clinic-dashboard/settings/appointments/online-booking";

const VALID_FIELD_MODES = new Set(["HIDDEN", "OPTIONAL", "REQUIRED"]);
const VALID_PAYMENT_MODES = new Set([
  "NONE",
  "DEPOSIT_FIXED",
  "DEPOSIT_PERCENT",
  "FULL",
]);
const VALID_NOSHOW_POLICIES = new Set(["FORFEIT", "WALLET_CREDIT", "REFUND"]);

export interface StaffDepositRuleItem {
  clinicUserId: string;
  paymentMode: "NONE" | "DEPOSIT_FIXED" | "DEPOSIT_PERCENT" | "FULL";
  depositAmount: number;
  noShowPolicy: "INHERIT" | "FORFEIT" | "WALLET_CREDIT" | "REFUND";
}

function sanitizeSlug(raw: string): string {
  return normalizePersianDigits(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export interface SaveOnlineBookingSettingInput {
  isEnabled: boolean;
  slug: string;
  requireOtp: boolean;
  allowMultiSubService: boolean;
  allowMultiService: boolean;
  skipSingleStaffStep: boolean;
  maxSecretaryRequestDates: number;
  is24Hours: boolean;
  genderFieldMode: string;
  birthDateFieldMode: string;
  nationalIdFieldMode: string;
  paymentMode: string;
  depositAmount: number;
  noShowPolicy: string;
  staffDepositRules: StaffDepositRuleItem[];
  maxPendingPerClient: number;
  welcomeMessage?: string | null;
}

export async function saveOnlineBookingSettingAction(
  input: SaveOnlineBookingSettingInput
): Promise<{ success: boolean; error?: string; slug?: string }> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const canManage =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "appointments.settings") ||
      hasPermission(ctx.clinicUser, "management.settings");

    if (!canManage) {
      return {
        success: false,
        error: "شما مجوز مدیریت تنظیمات نوبت‌دهی آنلاین را ندارید.",
      };
    }

    const hasSmartMultiBookingModule = await hasClinicModuleAccess(
      ctx.clinicId,
      "smart_multi_booking"
    );
    if (!hasSmartMultiBookingModule && input.allowMultiService) {
      return {
        success: false,
        error:
          "ماژول «رزرو چندخدمتی هوشمند» برای کلینیک شما فعال نیست. برای فعال‌سازی با پشتیبانی تماس بگیرید.",
      };
    }

    const cleanSlug = sanitizeSlug(input.slug);
    if (!cleanSlug || cleanSlug.length < 3 || cleanSlug.length > 50) {
      return {
        success: false,
        error:
          "اسلاگ اختصاصی باید بین ۳ تا ۵۰ کاراکتر و شامل حروف انگلیسی، عدد یا خط تیره (-) باشد.",
      };
    }

    const existingSlugOwner = await prisma.onlineBookingSetting.findUnique({
      where: { slug: cleanSlug },
      select: { clinicId: true },
    });

    if (existingSlugOwner && existingSlugOwner.clinicId !== ctx.clinicId) {
      return {
        success: false,
        error:
          "این اسلاگ قبلاً توسط کلینیک دیگری ثبت شده است. اسلاگ دیگری انتخاب کنید.",
      };
    }

    const genderFieldMode = VALID_FIELD_MODES.has(input.genderFieldMode)
      ? input.genderFieldMode
      : "OPTIONAL";
    const birthDateFieldMode = VALID_FIELD_MODES.has(input.birthDateFieldMode)
      ? input.birthDateFieldMode
      : "OPTIONAL";
    const nationalIdFieldMode = VALID_FIELD_MODES.has(input.nationalIdFieldMode)
      ? input.nationalIdFieldMode
      : "OPTIONAL";
    const paymentMode = VALID_PAYMENT_MODES.has(input.paymentMode)
      ? input.paymentMode
      : "NONE";
    const noShowPolicy = VALID_NOSHOW_POLICIES.has(input.noShowPolicy)
      ? input.noShowPolicy
      : "FORFEIT";

    let depositAmount = Math.max(
      0,
      Math.floor(
        Number(normalizePersianDigits(String(input.depositAmount || 0))) || 0
      )
    );
    if (paymentMode === "DEPOSIT_PERCENT") {
      depositAmount = Math.min(100, depositAmount);
    }
    if (paymentMode === "NONE" || paymentMode === "FULL") {
      depositAmount = 0;
    }

    const maxPendingPerClient = Math.max(
      1,
      Math.min(
        10,
        Math.floor(
          Number(
            normalizePersianDigits(String(input.maxPendingPerClient || 2))
          ) || 2
        )
      )
    );

    const maxSecretaryRequestDates = Math.max(
      1,
      Math.min(
        14,
        Math.floor(
          Number(
            normalizePersianDigits(String(input.maxSecretaryRequestDates || 5))
          ) || 5
        )
      )
    );

    const activeStaff = await prisma.clinicUser.findMany({
      where: { clinicId: ctx.clinicId, deletedAt: null },
      select: { id: true },
    });
    const validStaffIds = new Set(activeStaff.map((s) => s.id));

    const seenStaff = new Set<string>();
    const cleanStaffRules: StaffDepositRuleItem[] = [];

    for (const rule of input.staffDepositRules || []) {
      if (!rule?.clinicUserId || !validStaffIds.has(rule.clinicUserId)) continue;
      if (seenStaff.has(rule.clinicUserId)) continue;
      seenStaff.add(rule.clinicUserId);

      const mode = VALID_PAYMENT_MODES.has(rule.paymentMode)
        ? rule.paymentMode
        : "NONE";
      let amt = Math.max(
        0,
        Math.floor(
          Number(normalizePersianDigits(String(rule.depositAmount || 0))) || 0
        )
      );
      if (mode === "DEPOSIT_PERCENT") amt = Math.min(100, amt);
      if (mode === "NONE" || mode === "FULL") amt = 0;

      const policy =
        rule.noShowPolicy === "INHERIT" ||
        VALID_NOSHOW_POLICIES.has(rule.noShowPolicy)
          ? rule.noShowPolicy
          : "INHERIT";

      cleanStaffRules.push({
        clinicUserId: rule.clinicUserId,
        paymentMode: mode,
        depositAmount: amt,
        noShowPolicy: policy,
      });
    }

    const effectiveAllowMultiService = hasSmartMultiBookingModule
      ? Boolean(input.allowMultiService)
      : false;

    const clinicRow = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { fileCompletenessConfig: true },
    });
    const prevConfig =
      clinicRow?.fileCompletenessConfig &&
      typeof clinicRow.fileCompletenessConfig === "object"
        ? (clinicRow.fileCompletenessConfig as Record<string, unknown>)
        : {};

    await prisma.$transaction([
      prisma.onlineBookingSetting.upsert({
        where: { clinicId: ctx.clinicId },
        create: {
          clinicId: ctx.clinicId,
          isEnabled: Boolean(input.isEnabled),
          slug: cleanSlug,
          requireOtp: Boolean(input.requireOtp),
          allowMultiSubService: Boolean(input.allowMultiSubService),
          allowMultiService: effectiveAllowMultiService,
          maxSecretaryRequestDates,
          is24Hours: Boolean(input.is24Hours),
          genderFieldMode,
          birthDateFieldMode,
          nationalIdFieldMode,
          paymentMode,
          depositAmount,
          noShowPolicy,
          staffDepositRules: JSON.parse(JSON.stringify(cleanStaffRules)),
          maxPendingPerClient,
          welcomeMessage: input.welcomeMessage?.trim() || null,
        },
        update: {
          isEnabled: Boolean(input.isEnabled),
          slug: cleanSlug,
          requireOtp: Boolean(input.requireOtp),
          allowMultiSubService: Boolean(input.allowMultiSubService),
          allowMultiService: effectiveAllowMultiService,
          maxSecretaryRequestDates,
          is24Hours: Boolean(input.is24Hours),
          genderFieldMode,
          birthDateFieldMode,
          nationalIdFieldMode,
          paymentMode,
          depositAmount,
          noShowPolicy,
          staffDepositRules: JSON.parse(JSON.stringify(cleanStaffRules)),
          maxPendingPerClient,
          welcomeMessage: input.welcomeMessage?.trim() || null,
        },
      }),
      prisma.clinic.update({
        where: { id: ctx.clinicId },
        data: {
          fileCompletenessConfig: {
            ...prevConfig,
            onlineBookingSkipSingleStaff: Boolean(input.skipSingleStaffStep),
          } as never,
        },
      }),
    ]);

    revalidatePath(SETTINGS_PATH);
    revalidatePath(`/book/${cleanSlug}`);
    return { success: true, slug: cleanSlug };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ذخیره تنظیمات نوبت‌دهی آنلاین.",
    };
  }
}
