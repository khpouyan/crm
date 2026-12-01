// components/clinic-dashboard/sms/clinic-sms-utils.ts
import type { KavenegarTokenSlot } from "@/components/admin-dashboard/sms/types";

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
      { id: "b-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "b-3", label: "تاریخ نوبت", variableKey: "appointmentDate", tokenSlot: "token3", isNumeric: false, sampleValue: "1405/09/10" },
      { id: "b-4", label: "زمان نوبت", variableKey: "appointmentTime", tokenSlot: "token10", isNumeric: false, sampleValue: "16:00" },
      { id: "b-5", label: "شماره تماس", variableKey: "contactPhone", tokenSlot: "token20", isNumeric: true, isStaticText: true, sampleValue: "" },
    ],
  },
  {
    key: "APPOINTMENT_EDITED",
    title: "ویرایش نوبت",
    description: "اطلاع‌رسانی تغییر تاریخ یا ساعت نوبت جدید",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "be-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "be-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "be-3", label: "تاریخ نوبت جدید", variableKey: "newAppointmentDate", tokenSlot: "token3", isNumeric: false, sampleValue: "1405/09/12" },
      { id: "be-4", label: "ساعت نوبت جدید", variableKey: "newAppointmentTime", tokenSlot: "token10", isNumeric: false, sampleValue: "17:30" },
    ],
  },
  {
    key: "APPOINTMENT_CANCELED",
    title: "حذف نوبت",
    description: "اطلاع‌رسانی لغو یا حذف نوبت مراجع",
    isEnabled: true,
    messagesCount: 1,
    buttons: [
      { id: "bc-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bc-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bc-3", label: "تاریخ نوبت", variableKey: "appointmentDate", tokenSlot: "token3", isNumeric: false, sampleValue: "1405/09/10" },
    ],
  },
  {
    key: "APPOINTMENT_REMINDER",
    title: "یادآوری نوبت",
    description: "یادآوری زمان مراجعه پیش از نوبت",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "br-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "br-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "br-3", label: "تاریخ نوبت", variableKey: "appointmentDate", tokenSlot: "token3", isNumeric: false, sampleValue: "1405/09/10" },
      { id: "br-4", label: "زمان نوبت", variableKey: "appointmentTime", tokenSlot: "token10", isNumeric: false, sampleValue: "16:00" },
    ],
  },
  {
    key: "SERVICE_REGISTERED",
    title: "ثبت سرویس",
    description: "پیام پس از ثبت خدمت و زیرسرویس",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "bs-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bs-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bs-3", label: "خدمات", variableKey: "serviceTitle", tokenSlot: "token3", isNumeric: false, sampleValue: "سرویس" },
    ],
  },
  {
    key: "BIRTHDAY",
    title: "تبریک روز تولد",
    description: "ارسال پیام تبریک تولد همراه با کد تخفیف",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "bb-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bb-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bb-3", label: "کد تخفیف", variableKey: "discountCode", tokenSlot: "token3", isNumeric: false, sampleValue: "BDAY" },
    ],
  },
  {
    key: "SURVEY",
    title: "نظرسنجی",
    description: "ارسال لینک نظرسنجی پس از مراجعه",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "bsr-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bsr-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bsr-3", label: "لینک نظرسنجی", variableKey: "surveyLink", tokenSlot: "token3", isNumeric: false, sampleValue: "https://clinito.ir" },
    ],
  },
  {
    key: "PAYMENT",
    title: "پرداختی",
    description: "رسید ثبت پرداخت یا فاکتور",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "bp-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bp-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bp-3", label: "مبلغ", variableKey: "walletCharge", tokenSlot: "token3", isNumeric: true, sampleValue: "1000000" },
    ],
  },
  {
    key: "FILE_REGISTERED",
    title: "ثبت پرونده",
    description: "خوش‌آمدگویی و تایید تشکیل پرونده جدید",
    isEnabled: true,
    messagesCount: 1,
    buttons: [
      { id: "bf-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bf-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
    ],
  },
  {
    key: "DISCOUNT_CODE",
    title: "کد تخفیف",
    description: "ارسال کد تخفیف اختصاصی به مراجع",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "bd-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bd-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bd-3", label: "کد تخفیف", variableKey: "discountCode", tokenSlot: "token3", isNumeric: false, sampleValue: "OFF15" },
    ],
  },
  {
    key: "WALLET_DECREASED",
    title: "پیام کاهش کیف پول",
    description: "اطلاع‌رسانی برداشت یا کسر از کیف پول",
    isEnabled: false,
    messagesCount: 1,
    buttons: [
      { id: "bwd-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bwd-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bwd-3", label: "مبلغ", variableKey: "walletCharge", tokenSlot: "token3", isNumeric: true, sampleValue: "500000" },
    ],
  },
  {
    key: "WALLET_INCREASED",
    title: "پیام افزایش کیف پول",
    description: "اطلاع‌رسانی شارژ یا واریز به کیف پول",
    isEnabled: true,
    messagesCount: 1,
    buttons: [
      { id: "bwi-1", label: "نام کاربر", variableKey: "clientName", tokenSlot: "token", isNumeric: false, sampleValue: "مراجع" },
      { id: "bwi-2", label: "نام کلینیک", variableKey: "clinicName", tokenSlot: "token2", isNumeric: false, isStaticText: true, sampleValue: "کلینیک" },
      { id: "bwi-3", label: "مبلغ", variableKey: "walletCharge", tokenSlot: "token3", isNumeric: true, sampleValue: "1000000" },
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
      return clinic.name || fallback || "کلینیک";
    case "contactPhone":
    case "clinicPhone":
      return clinic.phone || fallback || "";
    case "clinicAddress":
      return clinic.address || fallback || "";
    case "clinicCity":
      return clinic.city || clinic.province || fallback || "";
    default:
      return fallback || clinic.name || "";
  }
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
