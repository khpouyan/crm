export type ProfileFieldKey =
  | "fullName"
  | "nationalId"
  | "gender"
  | "birthDate"
  | "location"
  | "postalCode"
  | "address"
  | "socialProfiles"
  | "refundBank"
  | "medications"
  | "allergies"
  | "medicalHistory";

export interface ProfileFieldDefinition {
  key: ProfileFieldKey;
  label: string;
}

export const ALL_PROFILE_FIELDS: ProfileFieldDefinition[] = [
  { key: "fullName", label: "نام و نام خانوادگی" },
  { key: "nationalId", label: "کد ملی" },
  { key: "gender", label: "جنسیت" },
  { key: "birthDate", label: "تاریخ تولد" },
  { key: "location", label: "استان و شهر" },
  { key: "postalCode", label: "کد پستی" },
  { key: "address", label: "آدرس" },
  { key: "socialProfiles", label: "شبکه‌های اجتماعی" },
  { key: "refundBank", label: "شماره کارت / شبا بازگشت وجه" },
  { key: "medications", label: "لیست داروهای مصرفی" },
  { key: "allergies", label: "حساسیت‌ها و آلرژی‌ها" },
  { key: "medicalHistory", label: "سوابق پزشکی" },
];

export const DEFAULT_PROFILE_FIELDS: ProfileFieldKey[] = [
  "fullName",
  "nationalId",
  "gender",
  "birthDate",
  "location",
  "postalCode",
  "socialProfiles",
  "refundBank",
];

export interface ClientProfileSnapshot {
  fullName?: string | null;
  nationalId?: string | null;
  gender?: string | null;
  birthDate?: Date | string | null;
  province?: string | null;
  city?: string | null;
  postalCode?: string | null;
  address?: string | null;
  socialProfiles?: unknown;
  refundCardNumber?: string | null;
  refundIban?: string | null;
  medicalProfile?: unknown;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function hasNonEmptyString(val: unknown): boolean {
  return typeof val === "string" && val.trim().length > 0;
}

export function isProfileFieldCompleted(
  profile: ClientProfileSnapshot,
  key: ProfileFieldKey
): boolean {
  const socials = asRecord(profile.socialProfiles);
  const medical = asRecord(profile.medicalProfile);

  switch (key) {
    case "fullName":
      return hasNonEmptyString(profile.fullName);
    case "nationalId":
      return hasNonEmptyString(profile.nationalId);
    case "gender":
      return hasNonEmptyString(profile.gender);
    case "birthDate":
      return Boolean(profile.birthDate);
    case "location":
      return hasNonEmptyString(profile.province) && hasNonEmptyString(profile.city);
    case "postalCode":
      return hasNonEmptyString(profile.postalCode);
    case "address":
      return hasNonEmptyString(profile.address);
    case "socialProfiles":
      return (
        hasNonEmptyString(socials.telegram) ||
        hasNonEmptyString(socials.whatsapp) ||
        hasNonEmptyString(socials.instagram) ||
        hasNonEmptyString(socials.bale) ||
        hasNonEmptyString(socials.eitaa)
      );
    case "refundBank":
      return (
        hasNonEmptyString(profile.refundCardNumber) ||
        hasNonEmptyString(profile.refundIban)
      );
    case "medications":
      return hasNonEmptyString(medical.medications) || medical.hasMedications === false;
    case "allergies":
      return hasNonEmptyString(medical.allergies) || medical.hasAllergies === false;
    case "medicalHistory":
      return (
        (Array.isArray(medical.conditions) && medical.conditions.length > 0) ||
        hasNonEmptyString(medical.specialDisease) ||
        hasNonEmptyString(medical.surgeryCount) ||
        hasNonEmptyString(medical.notes) ||
        medical.hasSpecialDisease === false
      );
    default:
      return false;
  }
}

export function calculateProfileCompleteness(
  profile: ClientProfileSnapshot,
  requiredFields?: ProfileFieldKey[]
): {
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingFields: ProfileFieldDefinition[];
} {
  const fields =
    requiredFields && requiredFields.length > 0
      ? requiredFields
      : DEFAULT_PROFILE_FIELDS;

  const missingFields: ProfileFieldDefinition[] = [];
  let completedCount = 0;

  for (const key of fields) {
    if (isProfileFieldCompleted(profile, key)) {
      completedCount += 1;
    } else {
      const def = ALL_PROFILE_FIELDS.find((f) => f.key === key);
      if (def) missingFields.push(def);
    }
  }

  const totalCount = fields.length;
  const percentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  return {
    percentage,
    completedCount,
    totalCount,
    missingFields,
  };
}
