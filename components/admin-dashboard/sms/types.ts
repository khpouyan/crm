// components/admin-dashboard/sms/types.ts
export type SmsApprovalStatus = "Rejected" | "PendingReview" | "Approved";

export type KavenegarTokenSlot =
  | "token"
  | "token2"
  | "token3"
  | "token10"
  | "token20";

export interface SiteSmsVariable {
  key: string;
  label: string;
  group: "مرکز و نوبت" | "مراجع و تماس" | "مالی و سیستم";
  isNumeric: boolean;
  sampleValue: string;
}

export interface CategoryVariableButton {
  id: string;
  label: string;
  variableKey: string;
  tokenSlot: KavenegarTokenSlot;
  isNumeric: boolean;
  isStaticText?: boolean;
  sampleValue: string;
}

export interface SmsMessageCategoryItem {
  id: string;
  key: string;
  title: string;
  description?: string | null;
  buttons: CategoryVariableButton[];
  isActive: boolean;
  sortOrder: number;
}

export interface AdminSmsTemplateItem {
  id: string;
  key: string;
  title: string;
  templateName: string;
  kavenegarTemplateId?: string | null;
  clinicIdPrefix?: string | null;
  eventCategory: string;
  sourceType: 0 | 1;
  sendMethod: 1 | 2;
  fallBackMethod: 0 | 1 | 2 | 3;
  switchTTL?: number | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  primaryLineNumber?: string | null;
  secondaryLineNumber?: string | null;
  approvalStatus: SmsApprovalStatus;
  patternText: string;
  textMessage?: string | null;
  voiceMessage?: string | null;
  tokenMapping: Partial<Record<KavenegarTokenSlot, string>>;
  isActive: boolean;
}

export interface SmsPackageItem {
  id: string;
  title: string;
  description: string;
  smsCount: number;
  voiceCallCount: number;
  priceRial: number;
  isActive: boolean;
  ordersCount: number;
}

export interface SmsWebhookItem {
  id: string;
  title: string;
  eventType: string;
  url: string;
  isActive: boolean;
  notes: string;
}

export interface AdminSmsSettingsData {
  defaultSourceType: 0 | 1;
  defaultFallBackMethod: 0 | 1 | 2 | 3;
  clinicSmsUnitPriceRial: number;
  clinicVoicePriceRial: number;
  webhookSecret: string;
}

export interface AdminSmsFinancialStats {
  totalSmsSent: number;
  totalVoiceSent: number;
  platformOtpSmsCount: number;
  platformOtpVoiceCount: number;
  totalPackageRevenueRial: number;
  kavenegarSmsUnitCostRial: number;
  kavenegarVoiceUnitCostRial: number;
  totalKavenegarCostRial: number;
  netProfitRial: number;
}

export interface KavenegarAccountSummary {
  connected: boolean;
  errorMessage?: string | null;
  remainCreditRial: number;
  remainCreditToman: number;
  accountType: string;
  expireDateUnix?: number;
  maxSmsPartsAvailable: number;
  maxVoiceCallsAvailable: number;
}

export const KAVENEGAR_SMS_COST_WITH_TAX = 1738 * 1.1; // 1911.8 ریال با 10% مالیات
export const KAVENEGAR_VOICE_COST_WITH_TAX = 2500 * 1.1; // 2750 ریال با 10% مالیات
export const PERSIAN_SMS_TOTAL_CAPACITY = 70;
export const PERSIAN_LAGHV_11_RESERVED_CHARS = 6;
export const PERSIAN_SMS_USABLE_FIRST_PART =
  PERSIAN_SMS_TOTAL_CAPACITY - PERSIAN_LAGHV_11_RESERVED_CHARS; // 64 کاراکتر

export const SITE_SMS_VARIABLES: SiteSmsVariable[] = [
  {
    key: "clinicName",
    label: "نام کلینیک",
    group: "مرکز و نوبت",
    isNumeric: false,
    sampleValue: "کلینیک آراما",
  },
  {
    key: "appointmentDate",
    label: "تاریخ نوبت",
    group: "مرکز و نوبت",
    isNumeric: false,
    sampleValue: "1405/08/02",
  },
  {
    key: "appointmentTime",
    label: "ساعت نوبت",
    group: "مرکز و نوبت",
    isNumeric: false,
    sampleValue: "16:05",
  },
  {
    key: "newAppointmentDate",
    label: "تاریخ نوبت جدید",
    group: "مرکز و نوبت",
    isNumeric: false,
    sampleValue: "1405/08/05",
  },
  {
    key: "newAppointmentTime",
    label: "ساعت نوبت جدید",
    group: "مرکز و نوبت",
    isNumeric: false,
    sampleValue: "18:30",
  },
  {
    key: "serviceTitle",
    label: "سرویس یا زیرسرویس در بخش خاص",
    group: "مرکز و نوبت",
    isNumeric: false,
    sampleValue: "پوست - لیزر موهای زائد",
  },
  {
    key: "clientName",
    label: "نام کلاینت",
    group: "مراجع و تماس",
    isNumeric: false,
    sampleValue: "پویان خیراندیش",
  },
  {
    key: "contactPhone",
    label: "شماره تماس",
    group: "مراجع و تماس",
    isNumeric: true,
    sampleValue: "09186975090",
  },
  {
    key: "discountCode",
    label: "کد تخفیف",
    group: "مالی و سیستم",
    isNumeric: false,
    sampleValue: "BIRTH20",
  },
  {
    key: "surveyLink",
    label: "لینک نظرسنجی",
    group: "مالی و سیستم",
    isNumeric: false,
    sampleValue: "https://clinito.ir/s/abc",
  },
  {
    key: "otpCode",
    label: "کد OTP",
    group: "مالی و سیستم",
    isNumeric: true,
    sampleValue: "48291",
  },
  {
    key: "walletCharge",
    label: "شارژ کیف پول / مبلغ",
    group: "مالی و سیستم",
    isNumeric: true,
    sampleValue: "1500000",
  },
];

export const DEFAULT_SMS_CATEGORIES: SmsMessageCategoryItem[] = [
  {
    id: "default-cat-appointment",
    key: "APPOINTMENT",
    title: "نوبت‌دهی و یادآوری",
    description: "اطلاعات کلی، سرویس و زیرسرویس‌ها، تاریخ و ساعت نوبت",
    isActive: true,
    sortOrder: 1,
    buttons: [
      {
        id: "btn-app-client",
        label: "نام مراجع",
        variableKey: "clientName",
        tokenSlot: "token",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "پویان خیراندیش",
      },
      {
        id: "btn-app-clinic",
        label: "نام کلینیک",
        variableKey: "clinicName",
        tokenSlot: "token2",
        isNumeric: false,
        isStaticText: true,
        sampleValue: "کلینیک آراما",
      },
      {
        id: "btn-app-date",
        label: "تاریخ نوبت",
        variableKey: "appointmentDate",
        tokenSlot: "token3",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "1405/08/02",
      },
      {
        id: "btn-app-time",
        label: "ساعت نوبت",
        variableKey: "appointmentTime",
        tokenSlot: "token10",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "16:05",
      },
      {
        id: "btn-app-service",
        label: "سرویس و زیرسرویس",
        variableKey: "serviceTitle",
        tokenSlot: "token20",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "لیزر موهای زائد",
      },
    ],
  },
  {
    id: "default-cat-reschedule",
    key: "APPOINTMENT_RESCHEDULE",
    title: "جابه‌جایی / ویرایش نوبت",
    description: "دکمه‌های اختصاصی تاریخ و ساعت نوبت جدید همراه با اطلاعات مرکز و مراجع",
    isActive: true,
    sortOrder: 2,
    buttons: [
      {
        id: "btn-resch-client",
        label: "نام مراجع",
        variableKey: "clientName",
        tokenSlot: "token",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "پویان خیراندیش",
      },
      {
        id: "btn-resch-clinic",
        label: "نام کلینیک",
        variableKey: "clinicName",
        tokenSlot: "token2",
        isNumeric: false,
        isStaticText: true,
        sampleValue: "کلینیک آراما",
      },
      {
        id: "btn-resch-new-date",
        label: "تاریخ نوبت جدید",
        variableKey: "newAppointmentDate",
        tokenSlot: "token3",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "1405/08/05",
      },
      {
        id: "btn-resch-new-time",
        label: "ساعت نوبت جدید",
        variableKey: "newAppointmentTime",
        tokenSlot: "token10",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "18:30",
      },
    ],
  },
  {
    id: "default-cat-birthday",
    key: "BIRTHDAY",
    title: "تبریک تولد",
    description: "پیام تولد همراه با دکمه اختصاصی کد تخفیف",
    isActive: true,
    sortOrder: 3,
    buttons: [
      {
        id: "btn-bday-client",
        label: "نام مراجع",
        variableKey: "clientName",
        tokenSlot: "token",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "پویان خیراندیش",
      },
      {
        id: "btn-bday-clinic",
        label: "نام کلینیک",
        variableKey: "clinicName",
        tokenSlot: "token2",
        isNumeric: false,
        isStaticText: true,
        sampleValue: "کلینیک آراما",
      },
      {
        id: "btn-bday-discount",
        label: "کد تخفیف",
        variableKey: "discountCode",
        tokenSlot: "token3",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "BIRTH20",
      },
    ],
  },
  {
    id: "default-cat-survey",
    key: "SURVEY",
    title: "نظرسنجی پس از مراجعه",
    description: "دکمه اختصاصی لینک نظرسنجی همراه با اطلاعات کلینیک و مراجع",
    isActive: true,
    sortOrder: 4,
    buttons: [
      {
        id: "btn-srv-client",
        label: "نام مراجع",
        variableKey: "clientName",
        tokenSlot: "token",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "پویان خیراندیش",
      },
      {
        id: "btn-srv-clinic",
        label: "نام کلینیک",
        variableKey: "clinicName",
        tokenSlot: "token2",
        isNumeric: false,
        isStaticText: true,
        sampleValue: "کلینیک آراما",
      },
      {
        id: "btn-srv-link",
        label: "لینک نظرسنجی",
        variableKey: "surveyLink",
        tokenSlot: "token3",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "https://clinito.ir/s/abc",
      },
    ],
  },
];

export const DEFAULT_ADMIN_SMS_TEMPLATES: AdminSmsTemplateItem[] = [
  {
    id: "default-tpl-appointment",
    key: "appointment_booked",
    title: "ثبت نوبت جدید در کلینیک",
    templateName: "appointment-booked",
    eventCategory: "APPOINTMENT",
    sourceType: 0,
    sendMethod: 1,
    fallBackMethod: 0,
    approvalStatus: "Approved",
    patternText:
      "%token عزیز نوبت شما در کلینک %token2 در تاریخ %token3 درساعت %token10 ثبت شد شماره تماس: %token20",
    tokenMapping: {
      token: "clientName",
      token2: "clinicName",
      token3: "appointmentDate",
      token10: "appointmentTime",
      token20: "contactPhone",
    },
    isActive: true,
  },
  {
    id: "default-tpl-voice-reminder",
    key: "appointment_voice_reminder",
    title: "یادآوری صوتی نوبت کلینیک",
    templateName: "appointment-voice",
    eventCategory: "APPOINTMENT",
    sourceType: 0,
    sendMethod: 2,
    fallBackMethod: 1,
    approvalStatus: "PendingReview",
    patternText:
      "%token عزیز یادآوری نوبت شما در %token2 برای تاریخ %token3 ساعت %token10 شماره تماس $token20",
    tokenMapping: {
      token: "clientName",
      token2: "clinicName",
      token3: "appointmentDate",
      token10: "appointmentTime",
      token20: "contactPhone",
    },
    isActive: true,
  },
];

export function formatTokenPlaceholder(
  slot: KavenegarTokenSlot,
  variableKey?: string,
  sendMethod: 1 | 2 = 1
): string {
  if (sendMethod === 1) {
    return `%${slot}`;
  }
  const variable = SITE_SMS_VARIABLES.find((v) => v.key === variableKey);
  const prefix = variable?.isNumeric ? "$" : "%";
  return `${prefix}${slot}`;
}

export function calculatePersianSmsBreakdown(text: string): {
  resolvedLength: number;
  partsCount: number;
  firstPartCapacity: number;
  laghv11Chars: number;
} {
  const sampleReplaced = text
    .replace(/[$%]token20\b/g, "09186975090")
    .replace(/[$%]token10\b/g, "16:05")
    .replace(/[$%]token3\b/g, "1405/08/02")
    .replace(/[$%]token2\b/g, "کلینیک آراما")
    .replace(/[$%]token\b/g, "پویان خیراندیش");

  const resolvedLength = sampleReplaced.length;
  const laghv11Chars = PERSIAN_LAGHV_11_RESERVED_CHARS;
  const effectiveLength = resolvedLength + laghv11Chars;

  if (effectiveLength <= PERSIAN_SMS_TOTAL_CAPACITY) {
    return {
      resolvedLength,
      partsCount: 1,
      firstPartCapacity: PERSIAN_SMS_USABLE_FIRST_PART,
      laghv11Chars,
    };
  }

  const multiPartUnit = 67;
  const partsCount = Math.max(2, Math.ceil(effectiveLength / multiPartUnit));
  return {
    resolvedLength,
    partsCount,
    firstPartCapacity: PERSIAN_SMS_USABLE_FIRST_PART,
    laghv11Chars,
  };
}
