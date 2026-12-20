"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { AppointmentBookingSource, AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  isValidIranPhone,
  normalizeIranPhone,
} from "@/lib/localization/iranian-mobile";
import { isValidNationalId } from "@/lib/localization/national-id";
import { toPersianDigits } from "@/lib/localization/persian-date";
import {
  evaluateAppointmentSlot,
  findAvailableSlotsForDate,
  resolveCalendarDate,
  timeToMinutes,
  type AvailableSlotSuggestion,
} from "@/lib/domain/scheduling/availability";
import {
  findChainedBookingPackages,
  type AlternativeDaySuggestion,
  type ChainedBookingPackage,
  type ChainServiceRequest,
} from "@/lib/domain/scheduling/chain-solver";
import { sendOTPWithKavenegar } from "@/lib/integrations/kavenegar/kavenegar";
import { dispatchClientNotification } from "@/lib/integrations/notifications/dispatcher";
import type { StaffDepositRuleItem } from "@/app/clinic-dashboard/(dashboard)/settings/appointments/online-booking/actions";

export interface PublicSlotOption {
  startTime: string;
  endTime: string;
  therapistId: string | null;
  therapistName: string | null;
  spaceId: string | null;
  isSuggestedConsecutive?: boolean;
}

function resolveEffectivePaymentPolicy(params: {
  setting: {
    paymentMode: string;
    depositAmount: number;
    noShowPolicy: string;
    staffDepositRules: unknown;
  };
  therapistId: string | null;
  serviceTotalPrice: number;
}): {
  payableAmount: number;
  noShowPolicy: "FORFEIT" | "WALLET_CREDIT" | "REFUND";
} {
  const rules = Array.isArray(params.setting.staffDepositRules)
    ? (params.setting.staffDepositRules as StaffDepositRuleItem[])
    : [];

  const staffRule = params.therapistId
    ? rules.find((r) => r.clinicUserId === params.therapistId)
    : undefined;

  const mode = staffRule ? staffRule.paymentMode : params.setting.paymentMode;
  const amountSetting = staffRule
    ? staffRule.depositAmount
    : params.setting.depositAmount;

  const rawPolicy =
    staffRule && staffRule.noShowPolicy && staffRule.noShowPolicy !== "INHERIT"
      ? staffRule.noShowPolicy
      : params.setting.noShowPolicy;

  const noShowPolicy: "FORFEIT" | "WALLET_CREDIT" | "REFUND" =
    rawPolicy === "WALLET_CREDIT" || rawPolicy === "REFUND"
      ? rawPolicy
      : "FORFEIT";

  let payableAmount = 0;
  if (mode === "DEPOSIT_FIXED") {
    payableAmount = Math.max(0, amountSetting);
  } else if (mode === "DEPOSIT_PERCENT") {
    payableAmount = Math.max(
      0,
      Math.round((params.serviceTotalPrice * amountSetting) / 100)
    );
  } else if (mode === "FULL") {
    payableAmount = Math.max(0, params.serviceTotalPrice);
  }

  return { payableAmount, noShowPolicy };
}

export async function getPublicChainedSlotsAction(params: {
  slug: string;
  dateInput: string;
  items: ChainServiceRequest[];
}): Promise<{
  success: boolean;
  packages: ChainedBookingPackage[];
  alternativeDays: AlternativeDaySuggestion[];
  reason?: string;
}> {
  try {
    const setting = await prisma.onlineBookingSetting.findUnique({
      where: { slug: params.slug },
      select: { clinicId: true, isEnabled: true },
    });

    if (!setting || !setting.isEnabled) {
      return {
        success: false,
        packages: [],
        alternativeDays: [],
        reason: "نوبت‌دهی آنلاین برای این کلینیک فعال نیست.",
      };
    }

    const res = await findChainedBookingPackages({
      clinicId: setting.clinicId,
      dateInput: params.dateInput,
      items: params.items,
      maxGapMinutes: 30,
      maxPackages: 8,
      scanAlternativeDays: true,
    });

    return {
      success: true,
      packages: res.packages,
      alternativeDays: res.alternativeDays,
      reason: res.reason,
    };
  } catch (err: unknown) {
    return {
      success: false,
      packages: [],
      alternativeDays: [],
      reason:
        err instanceof Error
          ? err.message
          : "خطا در محاسبه پیشنهادهای هوشمند چندخدمتی.",
    };
  }
}

export async function getPublicAvailableSlotsAction(params: {
  slug: string;
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null;
  dateInput: string;
  durationOverrideMinutes?: number | null;
  excludeWindows?: Array<{ startTime: string; endTime: string }>;
  preferredAfterTime?: string | null;
}): Promise<{
  success: boolean;
  slots: PublicSlotOption[];
  reason?: string;
}> {
  try {
    const setting = await prisma.onlineBookingSetting.findUnique({
      where: { slug: params.slug },
      select: {
        clinicId: true,
        isEnabled: true,
      },
    });

    if (!setting || !setting.isEnabled) {
      return {
        success: false,
        slots: [],
        reason: "نوبت‌دهی آنلاین برای این کلینیک فعال نیست.",
      };
    }

    const clinicId = setting.clinicId;
    const excluded = (params.excludeWindows || []).map((w) => ({
      startMin: timeToMinutes(w.startTime),
      endMin: timeToMinutes(w.endTime),
    }));
    const preferredMin = params.preferredAfterTime
      ? timeToMinutes(params.preferredAfterTime)
      : null;

    function filterAndTag(rawSlots: PublicSlotOption[]): PublicSlotOption[] {
      return rawSlots
        .filter((s) => {
          const sMin = timeToMinutes(s.startTime);
          const eMin = timeToMinutes(s.endTime);
          return !excluded.some((ex) => sMin < ex.endMin && ex.startMin < eMin);
        })
        .map((s) => {
          const sMin = timeToMinutes(s.startTime);
          const isConsecutive =
            preferredMin !== null &&
            sMin >= preferredMin &&
            sMin <= preferredMin + 30;
          return { ...s, isSuggestedConsecutive: isConsecutive };
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    }

    if (!params.therapistId || params.therapistId === "ANY") {
      const eligibleStaff = await prisma.clinicUser.findMany({
        where: {
          clinicId,
          deletedAt: null,
          isActive: true,
          OR: [
            { hasAllServicesAccess: true },
            { assignedServices: { some: { id: params.serviceId } } },
          ],
        },
        include: {
          user: { select: { fullName: true, phone: true } },
        },
      });

      const mergedByStart = new Map<string, PublicSlotOption>();
      let firstReason: string | undefined;

      for (const st of eligibleStaff) {
        const res = await findAvailableSlotsForDate({
          clinicId,
          serviceId: params.serviceId,
          subServiceId: params.subServiceId || null,
          therapistId: st.id,
          dateInput: normalizePersianDigits(params.dateInput),
          includeConditionalOnCall: false,
          durationOverrideMinutes: params.durationOverrideMinutes,
        });

        if (res.slots.length === 0 && !firstReason && res.blockingReasons[0]) {
          firstReason = res.blockingReasons[0];
        }

        for (const s of res.slots) {
          if (!mergedByStart.has(s.startTime)) {
            mergedByStart.set(s.startTime, {
              startTime: s.startTime,
              endTime: s.endTime,
              therapistId: st.id,
              therapistName: st.user.fullName || st.jobTitle,
              spaceId: s.spaceId,
            });
          }
        }
      }

      const finalSlots = filterAndTag(Array.from(mergedByStart.values()));
      return {
        success: true,
        slots: finalSlots,
        reason:
          finalSlots.length === 0
            ? firstReason || "در این تاریخ زمان خالی برای این خدمت یافت نشد."
            : undefined,
      };
    }

    const res = await findAvailableSlotsForDate({
      clinicId,
      serviceId: params.serviceId,
      subServiceId: params.subServiceId || null,
      therapistId: params.therapistId,
      dateInput: normalizePersianDigits(params.dateInput),
      includeConditionalOnCall: false,
      durationOverrideMinutes: params.durationOverrideMinutes,
    });

    const mapped: PublicSlotOption[] = res.slots.map(
      (s: AvailableSlotSuggestion) => ({
        startTime: s.startTime,
        endTime: s.endTime,
        therapistId: params.therapistId ?? null,
        therapistName: null,
        spaceId: s.spaceId,
      })
    );

    const finalSlots = filterAndTag(mapped);

    return {
      success: true,
      slots: finalSlots,
      reason:
        finalSlots.length === 0
          ? res.blockingReasons[0] ||
            "در این تاریخ زمان خالی برای پرسنل انتخاب‌شده یافت نشد."
          : undefined,
    };
  } catch (err: unknown) {
    return {
      success: false,
      slots: [],
      reason:
        err instanceof Error
          ? err.message
          : "خطا در دریافت زمان‌های خالی نوبت‌دهی.",
    };
  }
}

export async function sendBookingOtpAction(params: {
  slug: string;
  phone: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const setting = await prisma.onlineBookingSetting.findUnique({
      where: { slug: params.slug },
      select: { isEnabled: true, requireOtp: true },
    });

    if (!setting || !setting.isEnabled) {
      return { success: false, error: "نوبت‌دهی آنلاین فعال نیست." };
    }

    const cleanPhone = normalizeIranPhone(params.phone);
    if (!isValidIranPhone(cleanPhone)) {
      return { success: false, error: "شماره موبایل معتبر نیست." };
    }

    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

    await prisma.otpVerification.deleteMany({
      where: { phone: cleanPhone },
    });

    await prisma.otpVerification.create({
      data: {
        phone: cleanPhone,
        code,
        expiresAt,
      },
    });

    await sendOTPWithKavenegar({
      receptor: cleanPhone,
      token: code,
    });

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "خطا در ارسال کد تایید پیامکی.",
    };
  }
}

export interface SubmitSecretaryBookingRequestInput {
  slug: string;
  items: Array<{
    serviceId: string;
    serviceTitle: string;
    subServiceIds: string[];
    subServiceTitles: string[];
    staffId: string;
    staffName: string | null;
  }>;
  preferredDates: Array<{
    jalaliDate: string;
    shifts: Array<"MORNING" | "AFTERNOON" | "NIGHT">;
  }>;
  fullName: string;
  phone: string;
  otpCode?: string;
  gender?: string;
  birthDate?: string;
  nationalId?: string;
  notes?: string;
}

export async function submitSecretaryBookingRequestAction(
  input: SubmitSecretaryBookingRequestInput
): Promise<{
  success: boolean;
  error?: string;
  clinicName?: string;
}> {
  try {
    if (!Array.isArray(input.items) || input.items.length === 0) {
      return { success: false, error: "حداقل یک خدمت باید انتخاب شود." };
    }
    if (!Array.isArray(input.preferredDates) || input.preferredDates.length === 0) {
      return { success: false, error: "حداقل یک تاریخ پیشنهادی انتخاب کنید." };
    }

    const setting = await prisma.onlineBookingSetting.findUnique({
      where: { slug: input.slug },
      include: {
        clinic: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!setting || !setting.isEnabled) {
      return {
        success: false,
        error: "نوبت‌دهی آنلاین برای این کلینیک فعال نیست.",
      };
    }

    const maxDates = setting.maxSecretaryRequestDates || 5;
    if (input.preferredDates.length > maxDates) {
      return {
        success: false,
        error: `حداکثر ${maxDates.toLocaleString("fa-IR")} تاریخ می‌توانید انتخاب کنید.`,
      };
    }

    const fullName = String(input.fullName || "").trim();
    if (fullName.length < 3) {
      return {
        success: false,
        error: "وارد کردن نام و نام خانوادگی (حداقل ۳ حرف) الزامی است.",
      };
    }

    const cleanPhone = normalizeIranPhone(input.phone || "");
    if (!isValidIranPhone(cleanPhone)) {
      return { success: false, error: "شماره موبایل وارد شده معتبر نیست." };
    }

    if (setting.requireOtp) {
      const cleanOtp = normalizePersianDigits(input.otpCode || "").trim();
      if (!cleanOtp) {
        return { success: false, error: "وارد کردن کد تایید پیامکی الزامی است." };
      }

      const otpRecord = await prisma.otpVerification.findFirst({
        where: {
          phone: cleanPhone,
          code: cleanOtp,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!otpRecord) {
        return {
          success: false,
          error: "کد تایید وارد شده نامعتبر یا منقضی شده است.",
        };
      }

      await prisma.otpVerification.deleteMany({
        where: { phone: cleanPhone },
      });
    }

    const cleanGender = input.gender?.trim() || null;
    if (setting.genderFieldMode === "REQUIRED" && !cleanGender) {
      return { success: false, error: "انتخاب جنسیت الزامی است." };
    }

    let parsedBirthDate: Date | null = null;
    if (input.birthDate?.trim()) {
      const resolvedBirth = resolveCalendarDate(input.birthDate.trim());
      if (!resolvedBirth) {
        return {
          success: false,
          error: "فرمت تاریخ تولد معتبر نیست (مثلاً ۱۳۷۵/۰۵/۱۲).",
        };
      }
      parsedBirthDate = resolvedBirth.utcMidnight;
    } else if (setting.birthDateFieldMode === "REQUIRED") {
      return { success: false, error: "وارد کردن تاریخ تولد الزامی است." };
    }

    const cleanNationalId =
      normalizePersianDigits(input.nationalId || "").replace(/\D/g, "") || null;
    if (setting.nationalIdFieldMode === "REQUIRED" && !cleanNationalId) {
      return { success: false, error: "وارد کردن کد ملی الزامی است." };
    }
    if (cleanNationalId && !isValidNationalId(cleanNationalId)) {
      return { success: false, error: "کد ملی وارد شده معتبر نیست." };
    }

    let existingClientId: string | null = null;
    const existingUser = await prisma.user.findUnique({
      where: { phone: cleanPhone },
      select: { id: true },
    });
    if (existingUser) {
      const existingClient = await prisma.client.findUnique({
        where: {
          userId_clinicId: {
            userId: existingUser.id,
            clinicId: setting.clinicId,
          },
        },
        select: { id: true },
      });
      existingClientId = existingClient?.id ?? null;
    }

    await prisma.bookingRequest.create({
      data: {
        clinicId: setting.clinicId,
        clientId: existingClientId,
        fullName,
        phone: cleanPhone,
        gender: cleanGender,
        birthDate: parsedBirthDate,
        nationalId: cleanNationalId,
        requestedItems: JSON.parse(JSON.stringify(input.items)),
        preferredDates: JSON.parse(JSON.stringify(input.preferredDates)),
        notes: input.notes?.trim() || null,
        status: "PENDING",
      },
    });

    revalidatePath("/clinic-dashboard/booking-requests");
    return { success: true, clinicName: setting.clinic.name };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ثبت درخواست نوبت برای منشی.",
    };
  }
}

export interface BookingItemPayload {
  serviceId: string;
  subServiceIds: string[];
  therapistId?: string | null;
  spaceId?: string | null;
  dateInput: string;
  startTime: string;
  durationOverrideMinutes?: number | null;
}

export interface SubmitOnlineBookingInput {
  slug: string;
  items: BookingItemPayload[];
  fullName: string;
  phone: string;
  otpCode?: string;
  gender?: string;
  birthDate?: string;
  nationalId?: string;
  notes?: string;
  paymentTrackingCode?: string;
}

export async function submitOnlineBookingAction(
  input: SubmitOnlineBookingInput
): Promise<{
  success: boolean;
  error?: string;
  bookingSummary?: {
    clinicName: string;
    statusLabel: string;
    totalDepositAmount: number;
    items: Array<{
      serviceTitle: string;
      subServiceTitles: string[];
      jalaliDate: string;
      startTime: string;
      endTime: string;
    }>;
  };
}> {
  try {
    if (!Array.isArray(input.items) || input.items.length === 0) {
      return { success: false, error: "حداقل یک خدمت باید انتخاب شود." };
    }

    const setting = await prisma.onlineBookingSetting.findUnique({
      where: { slug: input.slug },
      include: {
        clinic: {
          select: {
            id: true,
            name: true,
            fileNumberAutoEnabled: true,
            fileNumberStartFrom: true,
          },
        },
      },
    });

    if (!setting || !setting.isEnabled) {
      return {
        success: false,
        error: "نوبت‌دهی آنلاین برای این کلینیک غیرفعال است.",
      };
    }

    const clinicId = setting.clinicId;

    const fullName = String(input.fullName || "").trim();
    if (fullName.length < 3) {
      return {
        success: false,
        error: "وارد کردن نام و نام خانوادگی (حداقل ۳ حرف) الزامی است.",
      };
    }

    const cleanPhone = normalizeIranPhone(input.phone || "");
    if (!isValidIranPhone(cleanPhone)) {
      return {
        success: false,
        error: "شماره موبایل وارد شده معتبر نیست.",
      };
    }

    if (setting.requireOtp) {
      const cleanOtp = normalizePersianDigits(input.otpCode || "").trim();
      if (!cleanOtp) {
        return { success: false, error: "وارد کردن کد تایید پیامکی الزامی است." };
      }

      const otpRecord = await prisma.otpVerification.findFirst({
        where: {
          phone: cleanPhone,
          code: cleanOtp,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!otpRecord) {
        return {
          success: false,
          error: "کد تایید وارد شده نامعتبر یا منقضی شده است.",
        };
      }

      await prisma.otpVerification.deleteMany({
        where: { phone: cleanPhone },
      });
    }

    const cleanGender = input.gender?.trim() || null;
    if (setting.genderFieldMode === "REQUIRED" && !cleanGender) {
      return { success: false, error: "انتخاب جنسیت الزامی است." };
    }

    let parsedBirthDate: Date | null = null;
    if (input.birthDate?.trim()) {
      const resolvedBirth = resolveCalendarDate(input.birthDate.trim());
      if (!resolvedBirth) {
        return {
          success: false,
          error: "فرمت تاریخ تولد معتبر نیست (مثلاً ۱۳۷۵/۰۵/۱۲).",
        };
      }
      parsedBirthDate = resolvedBirth.utcMidnight;
    } else if (setting.birthDateFieldMode === "REQUIRED") {
      return { success: false, error: "وارد کردن تاریخ تولد الزامی است." };
    }

    const cleanNationalId =
      normalizePersianDigits(input.nationalId || "").replace(/\D/g, "") || null;
    if (setting.nationalIdFieldMode === "REQUIRED" && !cleanNationalId) {
      return { success: false, error: "وارد کردن کد ملی الزامی است." };
    }
    if (cleanNationalId && !isValidNationalId(cleanNationalId)) {
      return { success: false, error: "کد ملی وارد شده معتبر نیست." };
    }

    const existingUser = await prisma.user.findUnique({
      where: { phone: cleanPhone },
      select: { id: true },
    });
    if (existingUser) {
      const existingClient = await prisma.client.findUnique({
        where: { userId_clinicId: { userId: existingUser.id, clinicId } },
        select: { id: true },
      });
      if (existingClient) {
        const pendingCount = await prisma.appointment.count({
          where: {
            clinicId,
            clientId: existingClient.id,
            status: AppointmentStatus.PENDING,
            bookingSource: AppointmentBookingSource.AUTO,
          },
        });
        const maxAllowed = Math.max(1, setting.maxPendingPerClient || 2);
        if (pendingCount >= maxAllowed) {
          return {
            success: false,
            error: `شما در حال حاضر ${pendingCount.toLocaleString(
              "fa-IR"
            )} نوبت در انتظار تایید در این کلینیک دارید. لطفاً تا تایید پذیرش منتظر بمانید.`,
          };
        }
      }
    }

    const evaluatedItems: Array<{
      serviceId: string;
      serviceTitle: string;
      primarySubServiceId: string | null;
      subServiceTitles: string[];
      therapistId: string | null;
      spaceId: string | null;
      utcMidnight: Date;
      jalaliDate: string;
      computed: NonNullable<Awaited<ReturnType<typeof evaluateAppointmentSlot>>["computed"]>;
      timing: NonNullable<Awaited<ReturnType<typeof evaluateAppointmentSlot>>["timing"]>;
      depositAmount: number;
      depositPolicy: "FORFEIT" | "WALLET_CREDIT" | "REFUND";
    }> = [];

    let totalDepositAmount = 0;

    for (const item of input.items) {
      const resolvedDate = resolveCalendarDate(item.dateInput);
      if (!resolvedDate) {
        return { success: false, error: "یکی از تاریخ‌های انتخاب‌شده معتبر نیست." };
      }

      const resolvedTherapistId =
        item.therapistId && item.therapistId !== "ANY"
          ? item.therapistId
          : null;

      const service = await prisma.service.findFirst({
        where: { id: item.serviceId, clinicId },
        include: {
          subServices: {
            where:
              item.subServiceIds.length > 0
                ? { id: { in: item.subServiceIds } }
                : { id: "__none__" },
          },
        },
      });

      if (!service) {
        return { success: false, error: "یکی از خدمات انتخاب‌شده یافت نشد." };
      }

      const subServiceTitles = service.subServices.map((s) => s.title);
      const totalSubPrice = service.subServices.reduce(
        (acc, s) => acc + (s.price || 0),
        0
      );
      const primarySubServiceId = service.subServices[0]?.id ?? null;

      let computedDurationOverride: number | null =
        item.durationOverrideMinutes ?? null;
      if (service.subServices.length > 1) {
        computedDurationOverride = service.subServices.reduce(
          (acc, s) => acc + (s.durationMinutes ?? service.durationMinutes),
          0
        );
      }

      const evaluation = await evaluateAppointmentSlot({
        clinicId,
        serviceId: service.id,
        subServiceId: primarySubServiceId,
        therapistId: resolvedTherapistId,
        spaceId: item.spaceId || null,
        dateInput: resolvedDate.utcMidnight,
        startTime: item.startTime,
        bookingSource: AppointmentBookingSource.AUTO,
        durationOverrideMinutes: computedDurationOverride,
      });

      if (!evaluation.valid || !evaluation.computed || !evaluation.timing) {
        return {
          success: false,
          error:
            evaluation.reasons[0] ||
            `متاسفانه ساعت انتخاب‌شده برای «${service.title}» دیگر خالی نیست.`,
        };
      }

      const paymentPolicy = resolveEffectivePaymentPolicy({
        setting,
        therapistId: resolvedTherapistId,
        serviceTotalPrice: totalSubPrice,
      });

      totalDepositAmount += paymentPolicy.payableAmount;

      evaluatedItems.push({
        serviceId: service.id,
        serviceTitle: service.title,
        primarySubServiceId,
        subServiceTitles,
        therapistId: resolvedTherapistId,
        spaceId: evaluation.resolvedSpaceId,
        utcMidnight: resolvedDate.utcMidnight,
        jalaliDate: resolvedDate.jalaliDisplay,
        computed: evaluation.computed,
        timing: evaluation.timing,
        depositAmount: paymentPolicy.payableAmount,
        depositPolicy: paymentPolicy.noShowPolicy,
      });
    }

    if (totalDepositAmount > 0 && !input.paymentTrackingCode) {
      return {
        success: false,
        error: "برای تکمیل این نوبت، پرداخت مبلغ بیعانه الزامی است.",
      };
    }

    const bookedClient = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { phone: cleanPhone } });

      if (!user) {
        user = await tx.user.create({
          data: {
            phone: cleanPhone,
            fullName,
            nationalId: cleanNationalId,
          },
        });
      } else if (!user.fullName || (!user.nationalId && cleanNationalId)) {
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            fullName: user.fullName || fullName,
            ...(cleanNationalId && !user.nationalId
              ? { nationalId: cleanNationalId }
              : {}),
          },
        });
      }

      let client = await tx.client.findUnique({
        where: { userId_clinicId: { userId: user.id, clinicId } },
      });

      if (!client) {
        let nextFileNumber: number | null = null;
        if (setting.clinic.fileNumberAutoEnabled) {
          const maxRow = await tx.client.findFirst({
            where: { clinicId },
            orderBy: { fileNumber: { sort: "desc", nulls: "last" } },
            select: { fileNumber: true },
          });
          nextFileNumber = Math.max(
            (maxRow?.fileNumber ?? 0) + 1,
            setting.clinic.fileNumberStartFrom || 1001
          );
        }

        client = await tx.client.create({
          data: {
            clinicId,
            userId: user.id,
            fullName,
            fileNumber: nextFileNumber,
            gender: cleanGender,
            birthDate: parsedBirthDate,
            referralSource: "نوبت‌دهی آنلاین",
          },
        });
      } else {
        await tx.client.update({
          where: { id: client.id },
          data: {
            fullName: client.fullName || fullName,
            ...(cleanGender && !client.gender ? { gender: cleanGender } : {}),
            ...(parsedBirthDate && !client.birthDate
              ? { birthDate: parsedBirthDate }
              : {}),
          },
        });
      }

      for (const ev of evaluatedItems) {
        const subNote =
          ev.subServiceTitles.length > 1
            ? `[زیرسرویس‌های انتخابی: ${ev.subServiceTitles.join("، ")}]`
            : null;
        const payNote =
          ev.depositAmount > 0 && input.paymentTrackingCode
            ? `[بیعانه آنلاین: ${ev.depositAmount.toLocaleString(
                "fa-IR"
              )} تومان | کد پیگیری: ${input.paymentTrackingCode}]`
            : null;
        const noteText = [subNote, payNote, input.notes?.trim()]
          .filter(Boolean)
          .join("\n");

        await tx.appointment.create({
          data: {
            clinicId,
            clientId: client.id,
            serviceId: ev.serviceId,
            subServiceId: ev.primarySubServiceId,
            therapistId: ev.therapistId,
            spaceId: ev.spaceId,
            bookingSource: AppointmentBookingSource.AUTO,
            status: AppointmentStatus.PENDING,
            date: ev.utcMidnight,
            arrivalTime: ev.computed.arrivalTime,
            startTime: ev.computed.startTime,
            endTime: ev.computed.endTime,
            blockEndTime: ev.computed.blockEndTime,
            timingMode: ev.timing.timingMode,
            prepBeforeMinutes: ev.timing.prepBeforeMinutes,
            durationMinutes: ev.timing.durationMinutes,
            stage1Minutes: ev.timing.stage1Minutes,
            freeGapMinutes: ev.timing.freeGapMinutes,
            stage2Minutes: ev.timing.stage2Minutes,
            restAfterMinutes: ev.timing.restAfterMinutes,
            requiresPrivacy: ev.timing.requiresPrivacy,
            depositAmount: ev.depositAmount,
            depositPolicy: ev.depositAmount > 0 ? ev.depositPolicy : null,
            depositStatus: ev.depositAmount > 0 ? "PAID" : null,
            notes: noteText || null,
          },
        });
      }

      return { userId: user.id, clientId: client.id };
    });

    const firstEv = evaluatedItems[0];
    if (firstEv) {
      await dispatchClientNotification({
        userId: bookedClient.userId,
        clinicId,
        clientId: bookedClient.clientId,
        type: "APPOINTMENT",
        eventKey: "appointmentBooked",
        title: `ثبت نوبت آنلاین در ${setting.clinic.name}`,
        body:
          evaluatedItems.length > 1
            ? `${toPersianDigits(
                String(evaluatedItems.length)
              )} نوبت شما برای تاریخ ${toPersianDigits(
                firstEv.jalaliDate
              )} ساعت ${toPersianDigits(firstEv.computed.startTime)} ثبت شد.`
            : `نوبت «${firstEv.serviceTitle}» شما برای تاریخ ${toPersianDigits(
                firstEv.jalaliDate
              )} ساعت ${toPersianDigits(firstEv.computed.startTime)} ثبت شد.`,
        url: `/dashboard/clinics/${clinicId}?tab=appointments`,
      });
    }

    revalidatePath("/clinic-dashboard/calendar");
    revalidatePath(`/dashboard/clinics/${clinicId}`);

    return {
      success: true,
      bookingSummary: {
        clinicName: setting.clinic.name,
        statusLabel: "در انتظار تایید کلینیک",
        totalDepositAmount,
        items: evaluatedItems.map((ev) => ({
          serviceTitle: ev.serviceTitle,
          subServiceTitles: ev.subServiceTitles,
          jalaliDate: ev.jalaliDate,
          startTime: ev.computed.startTime,
          endTime: ev.computed.endTime,
        })),
      },
    };
  } catch (err: unknown) {
    console.error("submitOnlineBookingAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطای غیرمنتظره در ثبت نوبت آنلاین رخ داد.",
    };
  }
}
