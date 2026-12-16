import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { type ProfileFieldKey } from "@/lib/domain/client-portal/profile-completeness";
import {
  ClientProfileForm,
  type ClinicRewardConfigItem,
} from "@/components/client-portal/profile/client-profile-form";

export const dynamic = "force-dynamic";

function asRecord(val: unknown): Record<string, unknown> {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

function asString(val: unknown): string {
  return typeof val === "string" ? val : "";
}

export default async function ClientProfilePage() {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const clientProfiles = await prisma.client.findMany({
    where: { userId: user.id },
    select: {
      clinicId: true,
      additionalInfo: true,
      profileRewardClaimedAt: true,
      clinic: {
        select: {
          name: true,
          clientPortalConfig: true,
        },
      },
    },
  });

  const clinicRewardConfigs: ClinicRewardConfigItem[] = [];
  let clientPostalCode = "";

  for (const cp of clientProfiles) {
    if (!clientPostalCode) {
      const addInfo = asRecord(cp.additionalInfo);
      if (asString(addInfo.postalCode)) {
        clientPostalCode = asString(addInfo.postalCode);
      }
    }

    const cfg = asRecord(cp.clinic.clientPortalConfig);
    const enabled = Boolean(cfg.profileRewardEnabled);
    const amount = Number(cfg.profileRewardAmount ?? 0);
    if (enabled && amount > 0) {
      clinicRewardConfigs.push({
        clinicId: cp.clinicId,
        clinicName: cp.clinic.name,
        rewardAmount: amount,
        requiredFields: Array.isArray(cfg.profileRewardRequiredFields)
          ? (cfg.profileRewardRequiredFields as ProfileFieldKey[])
          : undefined,
        claimed: Boolean(cp.profileRewardClaimedAt),
      });
    }
  }

  const socials = asRecord(user.socialProfiles);
  const medical = asRecord(user.medicalProfile);

  const specialDisease = asString(medical.specialDisease);
  const surgeryCount = asString(medical.surgeryCount);
  const allergies = asString(medical.allergies);
  const medications = asString(medical.medications);
  const cosmeticHistory = asString(medical.cosmeticHistory);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          پروفایل من
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          اطلاعات هویتی، شبکه‌های اجتماعی، حساب بانکی بازگشت وجه و سوابق پزشکی شما
        </p>
      </div>

      <ClientProfileForm
        initialData={{
          fullName: user.fullName ?? "",
          nationalId: user.nationalId ?? "",
          gender: user.gender ?? "NONE",
          birthDateIso: user.birthDate ? user.birthDate.toISOString() : null,
          province: user.province ?? "",
          city: user.city ?? "",
          postalCode: asString(socials.postalCode) || clientPostalCode,
          address: user.address ?? "",
          socialProfiles: {
            telegram: asString(socials.telegram),
            whatsapp: asString(socials.whatsapp),
            instagram: asString(socials.instagram),
            bale: asString(socials.bale),
            eitaa: asString(socials.eitaa),
          },
          refundCardNumber: user.refundCardNumber ?? "",
          refundIban: user.refundIban ?? "",
          medicalProfile: {
            conditions: Array.isArray(medical.conditions)
              ? (medical.conditions as string[])
              : [],
            hasSpecialDisease: Boolean(medical.hasSpecialDisease ?? specialDisease),
            specialDisease,
            hasSurgeryHistory: Boolean(medical.hasSurgeryHistory ?? surgeryCount),
            surgeryCount,
            hasAllergies: Boolean(medical.hasAllergies ?? allergies),
            allergies,
            hasMedications: Boolean(medical.hasMedications ?? medications),
            medications,
            hasCosmeticHistory: Boolean(medical.hasCosmeticHistory ?? cosmeticHistory),
            cosmeticHistory,
            heightCm: asString(medical.heightCm),
            weightKg: asString(medical.weightKg),
            notes: asString(medical.notes),
          },
        }}
        clinicRewardConfigs={clinicRewardConfigs}
      />
    </div>
  );
}
