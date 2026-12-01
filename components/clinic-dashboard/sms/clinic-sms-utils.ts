// components/clinic-dashboard/sms/clinic-sms-utils.ts
import {
  SITE_SMS_VARIABLES,
  type KavenegarTokenSlot,
} from "@/components/admin-dashboard/sms/types";

export interface ClinicProfileInfo {
  id: string;
  name: string;
  phone?: string | null;
  city?: string | null;
  province?: string | null;
  address?: string | null;
}

export interface ClinicSystemCategoryCardData {
  key: string;
  title: string;
  description?: string | null;
  isEnabled: boolean;
  messagesCount: number;
  buttons: Array<{
    id: string;
    label: string;
    variableKey: string;
    tokenSlot: KavenegarTokenSlot;
    isNumeric: boolean;
    isStaticText?: boolean;
    sampleValue: string;
  }>;
}

export interface ClinicSystemMessageItem {
  id: string;
  categoryKey: string;
  title: string;
  templateName: string;
  patternText: string;
  sendMethod: 1 | 2;
  isDefaultAdmin: boolean;
  isActive: boolean;
  approvalStatus?: string;
  tokenMapping?: Partial<Record<KavenegarTokenSlot, string>>;
}

export const DEFAULT_CLINIC_SYSTEM_CATEGORIES: ClinicSystemCategoryCardData[] = [
  {
    key: "APPOINTMENT_BOOKED",
    title: "ثبت نوبت",
    description: "ارسال پیام پس از ثبت نوبت جدید برای مراجع",
    isEnabled: true,
    messagesCount: 1,
    buttons: [
      { id: "b-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "b-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "{{clinicName}}" },
      { id: "b-3", label: "تاریخ نوبت", variableKey: "appointmentDate", tokenSlot: "token3", isNumeric: false, sampleValue: "1405/09/10" },
      { id: "b-4", label: "زمان نوبت", variableKey: "appointmentTime", tokenSlot: "token10", isNumeric: false, sampleValue: "16:00" },
      { id: "b-5", label: "شماره تماس", variableKey: "contactPhone", tokenSlot: "token20", isNumeric: true, isStaticText: true, sampleValue: "" },
    ],
  },
];

export function buildClinicPrefixedTemplateName(
  clinicId: string,
  rawName: string
): string {
  const cleanClinicId = (clinicId || "").replace(/[^A-Za-z0-9]/g, "");
  const cleanBase = (rawName || "").replace(/[^A-Za-z0-9]/g, "");
  if (!cleanBase) return "";
  if (
    cleanClinicId &&
    !cleanBase.toLowerCase().startsWith(cleanClinicId.toLowerCase())
  ) {
    return `${cleanClinicId}${cleanBase}`;
  }
  return cleanBase;
}

export function resolveClinicStaticButtonValue(
  variableKey: string,
  clinic: ClinicProfileInfo,
  fallback?: string
): string {
  switch (variableKey) {
    case "clinicName":
      return "{{clinicName}}";
    case "contactPhone":
    case "clinicPhone":
      return clinic.phone || fallback || "";
    case "clinicAddress":
      return clinic.address || fallback || "";
    case "clinicCity":
      return clinic.city || clinic.province || fallback || "";
    default:
      return fallback || "{{clinicName}}";
  }
}

export function resolveClinicNameInText(
  text: string,
  clinicName: string
): string {
  const safeClinicName = (clinicName || "کلینیک").trim();
  return text.replace(/\{\{\s*clinicName\s*\}\}/gi, safeClinicName);
}

export function getTokenButtonLabel(
  tokenSlot: KavenegarTokenSlot,
  categoryButtons?: ClinicSystemCategoryCardData["buttons"],
  tokenMapping?: Partial<Record<KavenegarTokenSlot, string>>
): string {
  const mappedKey = tokenMapping?.[tokenSlot];
  if (mappedKey) {
    const foundVar = SITE_SMS_VARIABLES.find((v) => v.key === mappedKey);
    if (foundVar) return foundVar.label;
  }

  const matchedBtn = categoryButtons?.find(
    (b) => !b.isStaticText && b.tokenSlot === tokenSlot
  );
  if (matchedBtn?.label) return matchedBtn.label;

  const defaultSlotLabels: Record<KavenegarTokenSlot, string> = {
    token: "نام مراجع",
    token2: "نام کلینیک",
    token3: "تاریخ نوبت",
    token10: "ساعت نوبت",
    token20: "شماره تماس",
  };

  return defaultSlotLabels[tokenSlot] || tokenSlot;
}

export function findDuplicateTokensInText(text: string): string[] {
  const matches = text.match(/[$%]token(?:20|10|2|3)?\b/g) || [];
  const counts = new Map<string, number>();
  for (const m of matches) {
    const normalizedSlot = m.replace(/^[$%]/, "");
    counts.set(normalizedSlot, (counts.get(normalizedSlot) || 0) + 1);
  }
  const duplicates: string[] = [];
  for (const [slot, count] of counts.entries()) {
    if (count > 1) {
      duplicates.push(slot);
    }
  }
  return duplicates;
}
