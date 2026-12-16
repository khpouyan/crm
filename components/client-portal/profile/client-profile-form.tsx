"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { type CitySelectorValue } from "@/components/ui/city-selector";
import { persianProvinces } from "@/lib/localization/persian-provinces";
import {
  calculateProfileCompleteness,
  type ProfileFieldKey,
} from "@/lib/domain/client-portal/profile-completeness";
import { toPersianDigits } from "@/lib/localization/persian-date";
import { saveClientProfileAction } from "@/app/dashboard/(portal)/profile/actions";
import {
  ProfileCompletenessBanner,
  type ClinicRewardProgress,
} from "./profile-completeness-banner";
import { ProfileIdentitySection } from "./profile-identity-section";
import {
  ProfileSocialSection,
  type SocialProfilesState,
} from "./profile-social-section";
import { ProfileBankSection } from "./profile-bank-section";
import {
  ProfileMedicalSection,
  type MedicalProfileState,
} from "./profile-medical-section";

export interface ClinicRewardConfigItem {
  clinicId: string;
  clinicName: string;
  rewardAmount: number;
  requiredFields?: ProfileFieldKey[];
  claimed: boolean;
}

interface ClientProfileFormProps {
  initialData: {
    fullName: string;
    nationalId: string;
    gender: string;
    birthDateIso: string | null;
    province: string;
    city: string;
    postalCode: string;
    address: string;
    socialProfiles: SocialProfilesState;
    refundCardNumber: string;
    refundIban: string;
    medicalProfile: MedicalProfileState;
  };
  clinicRewardConfigs: ClinicRewardConfigItem[];
}

function resolveInitialLocation(
  provinceName: string,
  cityName: string
): CitySelectorValue {
  if (!provinceName) return { province: null, city: null };
  const province =
    persianProvinces.find((p) => p.name === provinceName) ?? null;
  if (!province) return { province: null, city: null };
  const city = province.cities.find((c) => c.name === cityName) ?? null;
  return { province, city };
}

export function ClientProfileForm({
  initialData,
  clinicRewardConfigs,
}: ClientProfileFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState(initialData.fullName);
  const [nationalId, setNationalId] = useState(initialData.nationalId);
  const [gender, setGender] = useState(initialData.gender || "NONE");
  const [birthDate, setBirthDate] = useState<Date | null>(
    initialData.birthDateIso ? new Date(initialData.birthDateIso) : null
  );
  const [location, setLocation] = useState<CitySelectorValue>(() =>
    resolveInitialLocation(initialData.province, initialData.city)
  );
  const [postalCode, setPostalCode] = useState(initialData.postalCode);
  const [address, setAddress] = useState(initialData.address);
  const [socialProfiles, setSocialProfiles] = useState<SocialProfilesState>(
    initialData.socialProfiles
  );
  const [cardNumber, setCardNumber] = useState(initialData.refundCardNumber);
  const [shaba, setShaba] = useState(
    initialData.refundIban.replace(/^IR/i, "")
  );
  const [medicalProfile, setMedicalProfile] = useState<MedicalProfileState>(
    initialData.medicalProfile
  );

  const liveSnapshot = useMemo(
    () => ({
      fullName,
      nationalId,
      gender: gender === "NONE" ? null : gender,
      birthDate,
      province: location.province?.name ?? null,
      city: location.city?.name ?? null,
      postalCode,
      address,
      socialProfiles,
      refundCardNumber: cardNumber,
      refundIban: shaba,
      medicalProfile,
    }),
    [
      fullName,
      nationalId,
      gender,
      birthDate,
      location,
      postalCode,
      address,
      socialProfiles,
      cardNumber,
      shaba,
      medicalProfile,
    ]
  );

  const overall = useMemo(
    () => calculateProfileCompleteness(liveSnapshot),
    [liveSnapshot]
  );

  const clinicRewards: ClinicRewardProgress[] = useMemo(
    () =>
      clinicRewardConfigs.map((cfg) => {
        const res = calculateProfileCompleteness(
          liveSnapshot,
          cfg.requiredFields
        );
        return {
          clinicId: cfg.clinicId,
          clinicName: cfg.clinicName,
          rewardAmount: cfg.rewardAmount,
          percentage: res.percentage,
          claimed: cfg.claimed,
          missingLabels: res.missingFields.map((f) => f.label),
        };
      }),
    [clinicRewardConfigs, liveSnapshot]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveClientProfileAction({
        fullName,
        nationalId,
        gender,
        birthDateIso: birthDate ? birthDate.toISOString() : null,
        province: location.province?.name ?? "",
        city: location.city?.name ?? "",
        postalCode,
        address,
        socialProfiles,
        refundCardNumber: cardNumber,
        refundIban: shaba,
        medicalProfile,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره پروفایل",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "پروفایل ذخیره شد",
        description: "اطلاعات شما با موفقیت ثبت و در تمام کلینیک‌ها همگام شد.",
      });

      if (res.rewardsGranted && res.rewardsGranted.length > 0) {
        for (const reward of res.rewardsGranted) {
          toastManager.add({
            type: "success",
            title: `پاداش ${reward.clinicName} واریز شد`,
            description: `مبلغ ${toPersianDigits(
              reward.amount.toLocaleString("en-US")
            )} تومان به کیف پول شما اضافه شد.`,
          });
        }
      }

      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ProfileCompletenessBanner
        overallPercentage={overall.percentage}
        missingLabels={overall.missingFields.map((f) => f.label)}
        clinicRewards={clinicRewards}
      />

      <ProfileIdentitySection
        fullName={fullName}
        onFullNameChange={setFullName}
        nationalId={nationalId}
        onNationalIdChange={setNationalId}
        gender={gender}
        onGenderChange={setGender}
        birthDate={birthDate}
        onBirthDateChange={setBirthDate}
        location={location}
        onLocationChange={setLocation}
        postalCode={postalCode}
        onPostalCodeChange={setPostalCode}
        address={address}
        onAddressChange={setAddress}
        disabled={isPending}
      />

      <ProfileSocialSection
        value={socialProfiles}
        onChange={setSocialProfiles}
        disabled={isPending}
      />

      <ProfileBankSection
        cardNumber={cardNumber}
        onCardNumberChange={setCardNumber}
        shaba={shaba}
        onShabaChange={setShaba}
        disabled={isPending}
      />

      <ProfileMedicalSection
        value={medicalProfile}
        onChange={setMedicalProfile}
        disabled={isPending}
      />

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          className="w-full gap-2 sm:w-auto"
          disabled={isPending}
        >
          <Save className="size-4" />
          {isPending ? "در حال ذخیره..." : "ذخیره اطلاعات پروفایل"}
        </Button>
      </div>
    </form>
  );
}
