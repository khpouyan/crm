export type WebPushEventKey =
  | "appointmentBooked"
  | "appointmentUpdated"
  | "appointmentCanceled"
  | "appointmentReschedule"
  | "appointmentReminder"
  | "discountAndOffers"
  | "walletTransactions";

export interface WebPushSettings {
  enabled: boolean;
  appointmentBooked: boolean;
  appointmentUpdated: boolean;
  appointmentCanceled: boolean;
  appointmentReschedule: boolean;
  appointmentReminder: boolean;
  discountAndOffers: boolean;
  walletTransactions: boolean;
}

export interface AppointmentReminderSettings {
  enabled: boolean;
  hoursBefore: number;
  allowClientConfirm: boolean;
  allowClientCancelRequest: boolean;
  sendViaWebPush: boolean;
}

export const DEFAULT_WEB_PUSH_SETTINGS: WebPushSettings = {
  enabled: true,
  appointmentBooked: true,
  appointmentUpdated: true,
  appointmentCanceled: true,
  appointmentReschedule: true,
  appointmentReminder: true,
  discountAndOffers: true,
  walletTransactions: true,
};

export const DEFAULT_REMINDER_SETTINGS: AppointmentReminderSettings = {
  enabled: true,
  hoursBefore: 24,
  allowClientConfirm: true,
  allowClientCancelRequest: true,
  sendViaWebPush: true,
};

export const REMINDER_HOURS_OPTIONS = [
  { value: "2", label: "۲ ساعت قبل از نوبت" },
  { value: "4", label: "۴ ساعت قبل از نوبت" },
  { value: "6", label: "۶ ساعت قبل از نوبت" },
  { value: "12", label: "۱۲ ساعت قبل از نوبت" },
  { value: "24", label: "۲۴ ساعت (۱ روز) قبل از نوبت" },
  { value: "48", label: "۴۸ ساعت (۲ روز) قبل از نوبت" },
];

export const WEB_PUSH_EVENT_OPTIONS: Array<{
  key: WebPushEventKey;
  label: string;
  description: string;
}> = [
  {
    key: "appointmentBooked",
    label: "ثبت نوبت جدید",
    description:
      "ارسال پوش هنگام ثبت نوبت از پرتال مراجعین، صفحه نوبت‌دهی آنلاین یا توسط پذیرش",
  },
  {
    key: "appointmentUpdated",
    label: "تایید یا ویرایش نوبت",
    description:
      "ارسال پوش هنگام تایید نهایی نوبت یا تغییر ساعت و تاریخ توسط کلینیک",
  },
  {
    key: "appointmentCanceled",
    label: "لغو نوبت",
    description: "ارسال پوش به مراجع در صورت لغو شدن نوبت از طرف کلینیک",
  },
  {
    key: "appointmentReschedule",
    label: "درخواست جابه‌جایی نوبت",
    description:
      "ارسال پوش هنگام ثبت یا بررسی درخواست تغییر زمان نوبت مراجع",
  },
  {
    key: "appointmentReminder",
    label: "یادآور قبل از نوبت",
    description:
      "ارسال پوش یادآوری پیش از زمان نوبت برای تایید حضور یا درخواست لغو",
  },
  {
    key: "discountAndOffers",
    label: "کدهای تخفیف، آفرها و کش‌بک",
    description:
      "ارسال پوش هنگام تعریف کد تخفیف اختصاصی، آفر عمومی یا جشنواره کش‌بک جدید",
  },
  {
    key: "walletTransactions",
    label: "تراکنش‌های کیف پول",
    description: "ارسال پوش هنگام شارژ آنلاین کیف پول یا دریافت پاداش",
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export function parseWebPushSettings(
  clientPortalConfig: unknown
): WebPushSettings {
  const root = asRecord(clientPortalConfig);
  const raw = asRecord(root.webPushSettings);

  return {
    enabled:
      raw.enabled === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.enabled
        : Boolean(raw.enabled),
    appointmentBooked:
      raw.appointmentBooked === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.appointmentBooked
        : Boolean(raw.appointmentBooked),
    appointmentUpdated:
      raw.appointmentUpdated === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.appointmentUpdated
        : Boolean(raw.appointmentUpdated),
    appointmentCanceled:
      raw.appointmentCanceled === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.appointmentCanceled
        : Boolean(raw.appointmentCanceled),
    appointmentReschedule:
      raw.appointmentReschedule === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.appointmentReschedule
        : Boolean(raw.appointmentReschedule),
    appointmentReminder:
      raw.appointmentReminder === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.appointmentReminder
        : Boolean(raw.appointmentReminder),
    discountAndOffers:
      raw.discountAndOffers === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.discountAndOffers
        : Boolean(raw.discountAndOffers),
    walletTransactions:
      raw.walletTransactions === undefined
        ? DEFAULT_WEB_PUSH_SETTINGS.walletTransactions
        : Boolean(raw.walletTransactions),
  };
}

export function parseAppointmentReminderSettings(
  clientPortalConfig: unknown
): AppointmentReminderSettings {
  const root = asRecord(clientPortalConfig);
  const raw = asRecord(root.reminderSettings);

  const parsedHours = Number(raw.hoursBefore);
  const hoursBefore =
    Number.isFinite(parsedHours) && parsedHours >= 1 && parsedHours <= 168
      ? Math.floor(parsedHours)
      : DEFAULT_REMINDER_SETTINGS.hoursBefore;

  return {
    enabled:
      raw.enabled === undefined
        ? DEFAULT_REMINDER_SETTINGS.enabled
        : Boolean(raw.enabled),
    hoursBefore,
    allowClientConfirm:
      raw.allowClientConfirm === undefined
        ? DEFAULT_REMINDER_SETTINGS.allowClientConfirm
        : Boolean(raw.allowClientConfirm),
    allowClientCancelRequest:
      raw.allowClientCancelRequest === undefined
        ? DEFAULT_REMINDER_SETTINGS.allowClientCancelRequest
        : Boolean(raw.allowClientCancelRequest),
    sendViaWebPush:
      raw.sendViaWebPush === undefined
        ? DEFAULT_REMINDER_SETTINGS.sendViaWebPush
        : Boolean(raw.sendViaWebPush),
  };
}
