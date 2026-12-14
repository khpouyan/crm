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
import {
  evaluateAppointmentSlot,
  findAvailableSlotsForDate,
  resolveCalendarDate,
  type AvailableSlotSuggestion,
} from "@/lib/domain/scheduling/availability";
import { sendOTPWithKavenegar } from "@/lib/integrations/kavenegar/kavenegar";
import type { StaffDepositRuleItem } from "@/app/clinic-dashboard/(dashboard)/settings/appointments/online-booking/actions";

export interface PublicSlotOption {
  startTime: string;
  endTime: string;
  therapistId: string | null;
  therapistName: string | null;
  spaceId: string | null;
}

function resolveEffectivePaymentPolicy(params: {
  setting: {
    paymentMode: string;
    depositAmount: number;
    noShowPolicy: string;
    staffDepositRules: unknown;
  };
  therapistId: string | null;
  subServicePrice: number;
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
      Math.round((params.subServicePrice * amountSetting) / 100)
    );
  } else if (mode === "FULL") {
    payableAmount = Math.max(0, params.subServicePrice);
  }

  return { payableAmount, noShowPolicy };
}

export async function getPublicAvailableSlotsAction(params: {
  slug: string;
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null; // "ANY" یا شناسه پرسنل
  dateInput: string; // YYYY/MM/DD شمسی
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

    // اگر کاربر گزینه «فرقی ندارد / اولین نوبت آزاد» را زده باشد
    if (!params.therapistId || params.therapistId === "ANY") {
      const eligibleStaff = await prisma.clinicUser.findMany({
        where: {
          clinicId,
          deletedAt: null,
          isActive: true,
          OR: [
            { isOwner: true },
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
        // stepMinutes ارسال نمی‌شود تا دقیقاً بر اساس زمان اختصاصی همین پرسنل و سرویس محاسبه شود
        const res = await findAvailableSlotsForDate({
          clinicId,
          serviceId: params.serviceId,
          subServiceId: params.subServiceId || null,
          therapistId: st.id,
          dateInput: normalizePersianDigits(params.dateInput),
          includeConditionalOnCall: false,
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

      const sorted = Array.from(mergedByStart.values()).sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      );

      return {
        success: true,
        slots: sorted,
        reason:
          sorted.length === 0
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

    return {
      success: true,
      slots: mapped,
      reason:
        mapped.length === 0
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

export interface SubmitOnlineBookingInput {
  slug: string;
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null;
  spaceId?: string | null;
  dateInput: string;
  startTime: string;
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
  appointmentId?: string;
  bookingSummary?: {
    clinicName: string;
    serviceTitle: string;
    jalaliDate: string;
    startTime: string;
    endTime: string;
    statusLabel: string;
    depositAmount: number;
  };
}> {
  try {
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

    // ۱. اعتبارسنجی فیلدهای اجباری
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

    // ۲. اعتبارسنجی OTP در صورت فعال بودن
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

    // ۳. اعتبارسنجی فیلدهای داینامیک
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

    // ۴. بررسی سقف نوبت‌های PENDING هم‌زمان برای این شماره موبایل در این کلینیک
    const existingUser = await prisma.user.findUnique({
      where: { phone: cleanPhone },
      select: { id: true },
    });
    if (existingUser) {
      const existingClient = await prisma.client.findUnique({
        where: {
          userId_clinicId: { userId: existingUser.id, clinicId },
        },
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

    // ۵. بررسی تاریخ، سرویس و اسلات خالی
    const resolvedDate = resolveCalendarDate(input.dateInput);
    if (!resolvedDate) {
      return { success: false, error: "تاریخ انتخاب‌شده معتبر نیست." };
    }

    const resolvedTherapistId =
      input.therapistId && input.therapistId !== "ANY"
        ? input.therapistId
        : null;

    const [service, subService, evaluation] = await Promise.all([
      prisma.service.findFirst({
        where: { id: input.serviceId, clinicId },
        select: { id: true, title: true },
      }),
      input.subServiceId
        ? prisma.subService.findFirst({
            where: { id: input.subServiceId, serviceId: input.serviceId },
            select: { id: true, price: true },
          })
        : Promise.resolve(null),
      evaluateAppointmentSlot({
        clinicId,
        serviceId: input.serviceId,
        subServiceId: input.subServiceId || null,
        therapistId: resolvedTherapistId,
        spaceId: input.spaceId || null,
        dateInput: resolvedDate.utcMidnight,
        startTime: input.startTime,
        bookingSource: AppointmentBookingSource.AUTO,
      }),
    ]);

    if (!service) {
      return { success: false, error: "خدمت انتخاب‌شده یافت نشد." };
    }

    if (!evaluation.valid || !evaluation.computed || !evaluation.timing) {
      return {
        success: false,
        error:
          evaluation.reasons[0] ||
          "متاسفانه این ساعت دیگر خالی نیست. لطفاً ساعت دیگری انتخاب کنید.",
      };
    }

    // ۶. محاسبه سمت سرور مبلغ بیعانه و قانون عدم مراجعه
    const paymentPolicy = resolveEffectivePaymentPolicy({
      setting,
      therapistId: resolvedTherapistId,
      subServicePrice: subService?.price ?? 0,
    });

    if (paymentPolicy.payableAmount > 0 && !input.paymentTrackingCode) {
      return {
        success: false,
        error: "برای تکمیل این نوبت، پرداخت مبلغ بیعانه الزامی است.",
      };
    }

    const paymentNote =
      paymentPolicy.payableAmount > 0 && input.paymentTrackingCode
        ? `[بیعانه آنلاین: ${paymentPolicy.payableAmount.toLocaleString(
            "fa-IR"
          )} تومان | کد پیگیری: ${input.paymentTrackingCode}]`
        : null;

    const finalNotes = [paymentNote, input.notes?.trim()]
      .filter(Boolean)
      .join("\n");

    const appointmentId = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { phone: cleanPhone },
      });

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
        where: {
          userId_clinicId: {
            userId: user.id,
            clinicId,
          },
        },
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

      const created = await tx.appointment.create({
        data: {
          clinicId,
          clientId: client.id,
          serviceId: service.id,
          subServiceId: input.subServiceId || null,
          therapistId: resolvedTherapistId,
          spaceId: evaluation.resolvedSpaceId,
          bookingSource: AppointmentBookingSource.AUTO,
          status: AppointmentStatus.PENDING,
          date: resolvedDate.utcMidnight,
          arrivalTime: evaluation.computed!.arrivalTime,
          startTime: evaluation.computed!.startTime,
          endTime: evaluation.computed!.endTime,
          blockEndTime: evaluation.computed!.blockEndTime,
          timingMode: evaluation.timing!.timingMode,
          prepBeforeMinutes: evaluation.timing!.prepBeforeMinutes,
          durationMinutes: evaluation.timing!.durationMinutes,
          stage1Minutes: evaluation.timing!.stage1Minutes,
          freeGapMinutes: evaluation.timing!.freeGapMinutes,
          stage2Minutes: evaluation.timing!.stage2Minutes,
          restAfterMinutes: evaluation.timing!.restAfterMinutes,
          requiresPrivacy: evaluation.timing!.requiresPrivacy,
          depositAmount: paymentPolicy.payableAmount,
          depositPolicy:
            paymentPolicy.payableAmount > 0 ? paymentPolicy.noShowPolicy : null,
          depositStatus: paymentPolicy.payableAmount > 0 ? "PAID" : null,
          notes: finalNotes || null,
        },
        select: { id: true },
      });

      return created.id;
    });

    revalidatePath("/clinic-dashboard/calendar");

    return {
      success: true,
      appointmentId,
      bookingSummary: {
        clinicName: setting.clinic.name,
        serviceTitle: service.title,
        jalaliDate: resolvedDate.jalaliDisplay,
        startTime: evaluation.computed.startTime,
        endTime: evaluation.computed.endTime,
        statusLabel: "در انتظار تایید کلینیک",
        depositAmount: paymentPolicy.payableAmount,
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
