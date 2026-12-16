"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { isValidNationalId } from "@/lib/localization/national-id";
import { isValidPostalCode } from "@/lib/localization/postal-code";
import {
  getIranianBankByCardNumber,
  getIranianBankByShaba,
  normalizeCardNumber,
  normalizeShaba,
  validateIranianCard,
  validateIranianShaba,
} from "@/lib/localization/iranian-bank";
import {
  calculateProfileCompleteness,
  type ProfileFieldKey,
} from "@/lib/domain/client-portal/profile-completeness";
import { toPersianDigits } from "@/lib/localization/persian-date";

export interface SaveClientProfileInput {
  fullName: string;
  nationalId: string;
  gender: string;
  birthDateIso: string | null;
  province: string;
  city: string;
  postalCode: string;
  address: string;
  socialProfiles: {
    telegram: string;
    whatsapp: string;
    instagram: string;
    bale: string;
    eitaa: string;
  };
  refundCardNumber: string;
  refundIban: string;
  medicalProfile: {
    conditions: string[];
    hasSpecialDisease: boolean;
    specialDisease: string;
    hasSurgeryHistory: boolean;
    surgeryCount: string;
    hasAllergies: boolean;
    allergies: string;
    hasMedications: boolean;
    medications: string;
    hasCosmeticHistory: boolean;
    cosmeticHistory: string;
    heightCm: string;
    weightKg: string;
    notes: string;
  };
}

export interface RewardGrantNotice {
  clinicName: string;
  amount: number;
}

export async function saveClientProfileAction(
  input: SaveClientProfileInput
): Promise<{
  success: boolean;
  error?: string;
  rewardsGranted?: RewardGrantNotice[];
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return { success: false, error: "نشست کاربری معتبر نیست. لطفاً دوباره وارد شوید." };
    }

    const cleanFullName = input.fullName.trim() || null;
    const cleanNationalId = normalizePersianDigits(input.nationalId ?? "")
      .replace(/\D/g, "")
      .trim();

    if (cleanNationalId) {
      if (!isValidNationalId(cleanNationalId, { checkPrefix: false })) {
        return { success: false, error: "کد ملی واردشده معتبر نیست." };
      }

      const existingNationalId = await prisma.user.findFirst({
        where: {
          nationalId: cleanNationalId,
          id: { not: user.id },
        },
        select: { id: true },
      });

      if (existingNationalId) {
        return {
          success: false,
          error: "این کد ملی قبلاً برای حساب کاربری دیگری ثبت شده است.",
        };
      }
    }

    const cleanPostalCode = normalizePersianDigits(input.postalCode ?? "")
      .replace(/\D/g, "")
      .trim();
    if (cleanPostalCode && !isValidPostalCode(cleanPostalCode)) {
      return {
        success: false,
        error: "کد پستی واردشده معتبر نیست (باید ۱۰ رقم و بدون صفر در ابتدا باشد).",
      };
    }

    const cleanCard = normalizeCardNumber(input.refundCardNumber);
    if (cleanCard && !validateIranianCard(cleanCard)) {
      return { success: false, error: "شماره کارت بانکی واردشده معتبر نیست." };
    }

    const cleanShaba = normalizeShaba(input.refundIban);
    if (cleanShaba && !validateIranianShaba(cleanShaba)) {
      return { success: false, error: "شماره شبای واردشده معتبر نیست." };
    }

    const detectedBank =
      (cleanCard ? getIranianBankByCardNumber(cleanCard)?.name : undefined) ??
      (cleanShaba ? getIranianBankByShaba(cleanShaba)?.name : undefined) ??
      null;

    const cleanGender =
      input.gender === "FEMALE" || input.gender === "MALE" ? input.gender : null;

    let parsedBirthDate: Date | null = null;
    if (input.birthDateIso) {
      const d = new Date(input.birthDateIso);
      if (!Number.isNaN(d.getTime())) {
        parsedBirthDate = d;
      }
    }

    const cleanProvince = input.province.trim() || null;
    const cleanCity = input.city.trim() || null;
    const cleanAddress = input.address.trim() || null;

    const cleanSocials = {
      telegram: input.socialProfiles.telegram.trim(),
      whatsapp: normalizePersianDigits(input.socialProfiles.whatsapp ?? "").trim(),
      instagram: input.socialProfiles.instagram.trim().replace(/^@+/, ""),
      bale: input.socialProfiles.bale.trim(),
      eitaa: input.socialProfiles.eitaa.trim(),
      postalCode: cleanPostalCode,
    };

    const cleanMedical = {
      conditions: Array.isArray(input.medicalProfile.conditions)
        ? input.medicalProfile.conditions
        : [],
      hasSpecialDisease: Boolean(input.medicalProfile.hasSpecialDisease),
      specialDisease: input.medicalProfile.hasSpecialDisease
        ? input.medicalProfile.specialDisease.trim()
        : "",
      hasSurgeryHistory: Boolean(input.medicalProfile.hasSurgeryHistory),
      surgeryCount: input.medicalProfile.hasSurgeryHistory
        ? input.medicalProfile.surgeryCount.trim()
        : "",
      hasAllergies: Boolean(input.medicalProfile.hasAllergies),
      allergies: input.medicalProfile.hasAllergies
        ? input.medicalProfile.allergies.trim()
        : "",
      hasMedications: Boolean(input.medicalProfile.hasMedications),
      medications: input.medicalProfile.hasMedications
        ? input.medicalProfile.medications.trim()
        : "",
      hasCosmeticHistory: Boolean(input.medicalProfile.hasCosmeticHistory),
      cosmeticHistory: input.medicalProfile.hasCosmeticHistory
        ? input.medicalProfile.cosmeticHistory.trim()
        : "",
      heightCm: normalizePersianDigits(input.medicalProfile.heightCm ?? "")
        .replace(/\D/g, "")
        .slice(0, 3),
      weightKg: normalizePersianDigits(input.medicalProfile.weightKg ?? "")
        .replace(/\D/g, "")
        .slice(0, 3),
      notes: input.medicalProfile.notes.trim(),
    };

    const rewardsGranted: RewardGrantNotice[] = [];

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          fullName: cleanFullName,
          nationalId: cleanNationalId || null,
          gender: cleanGender,
          birthDate: parsedBirthDate,
          province: cleanProvince,
          city: cleanCity,
          address: cleanAddress,
          socialProfiles: cleanSocials,
          refundCardNumber: cleanCard || null,
          refundIban: cleanShaba ? `IR${cleanShaba}` : null,
          refundBankName: detectedBank,
          medicalProfile: cleanMedical,
        },
      });

      const clientRecords = await tx.client.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          clinicId: true,
          additionalInfo: true,
          medicalRecord: true,
          profileRewardClaimedAt: true,
          clinic: {
            select: {
              name: true,
              clientPortalConfig: true,
            },
          },
        },
      });

      const snapshot = {
        fullName: cleanFullName,
        nationalId: cleanNationalId || null,
        gender: cleanGender,
        birthDate: parsedBirthDate,
        province: cleanProvince,
        city: cleanCity,
        postalCode: cleanPostalCode || null,
        address: cleanAddress,
        socialProfiles: cleanSocials,
        refundCardNumber: cleanCard || null,
        refundIban: cleanShaba ? `IR${cleanShaba}` : null,
        medicalProfile: cleanMedical,
      };

      for (const client of clientRecords) {
        const existingAdditional =
          client.additionalInfo &&
          typeof client.additionalInfo === "object" &&
          !Array.isArray(client.additionalInfo)
            ? (client.additionalInfo as Record<string, unknown>)
            : {};

        const existingMed =
          client.medicalRecord &&
          typeof client.medicalRecord === "object" &&
          !Array.isArray(client.medicalRecord)
            ? (client.medicalRecord as Record<string, unknown>)
            : {};

        await tx.client.update({
          where: { id: client.id },
          data: {
            fullName: cleanFullName ?? undefined,
            gender: cleanGender ?? undefined,
            birthDate: parsedBirthDate ?? undefined,
            additionalInfo: {
              ...existingAdditional,
              postalCode: cleanPostalCode,
              address: cleanAddress ?? "",
            },
            medicalRecord: {
              ...existingMed,
              conditions: cleanMedical.conditions,
              surgeryCount: cleanMedical.surgeryCount,
              allergies: cleanMedical.allergies,
              cosmeticHistory: cleanMedical.cosmeticHistory,
              specialDisease: cleanMedical.specialDisease,
              medications: cleanMedical.medications,
              heightCm: cleanMedical.heightCm,
              weightKg: cleanMedical.weightKg,
              notes: cleanMedical.notes,
            },
          },
        });

        const cfg =
          client.clinic.clientPortalConfig &&
          typeof client.clinic.clientPortalConfig === "object" &&
          !Array.isArray(client.clinic.clientPortalConfig)
            ? (client.clinic.clientPortalConfig as Record<string, unknown>)
            : {};

        const rewardEnabled = Boolean(cfg.profileRewardEnabled);
        const rewardAmount = Number(cfg.profileRewardAmount ?? 0);
        const requiredFields = Array.isArray(cfg.profileRewardRequiredFields)
          ? (cfg.profileRewardRequiredFields as ProfileFieldKey[])
          : undefined;

        if (
          rewardEnabled &&
          rewardAmount > 0 &&
          !client.profileRewardClaimedAt
        ) {
          const check = calculateProfileCompleteness(snapshot, requiredFields);
          if (check.percentage === 100) {
            await tx.client.update({
              where: { id: client.id },
              data: {
                walletBalance: { increment: rewardAmount },
                profileRewardClaimedAt: new Date(),
              },
            });

            await tx.walletTransaction.create({
              data: {
                clientId: client.id,
                type: "CREDIT",
                source: "PROFILE_REWARD",
                amount: rewardAmount,
                description: "پاداش تکمیل ۱۰۰٪ پروفایل مراجع",
              },
            });

            await tx.clientNotification.create({
              data: {
                clinicId: client.clinicId,
                clientId: client.id,
                userId: user.id,
                type: "REWARD",
                title: "پاداش تکمیل پروفایل واریز شد",
                body: `مبلغ ${toPersianDigits(
                  rewardAmount.toLocaleString("en-US")
                )} تومان بابت تکمیل پروفایل به کیف پول شما در «${
                  client.clinic.name
                }» واریز شد.`,
              },
            });

            rewardsGranted.push({
              clinicName: client.clinic.name,
              amount: rewardAmount,
            });
          }
        }
      }
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/profile");
    revalidatePath("/dashboard/clinics");

    return {
      success: true,
      rewardsGranted,
    };
  } catch (err) {
    console.error("saveClientProfileAction error:", err);
    return {
      success: false,
      error: "خطا در ذخیره اطلاعات پروفایل. لطفاً دوباره تلاش کنید.",
    };
  }
}
