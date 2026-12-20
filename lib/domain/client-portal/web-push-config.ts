export type WebPushEventKey =
  | "appointmentBooked"
  | "appointmentUpdated"
  | "appointmentCanceled"
  | "appointmentReschedule"
  | "discountAndOffers"
  | "walletTransactions";

export interface WebPushSettings {
  enabled: boolean;
  appointmentBooked: boolean;
  appointmentUpdated: boolean;
  appointmentCanceled: boolean;
  appointmentReschedule: boolean;
  discountAndOffers: boolean;
  walletTransactions: boolean;
}

export const DEFAULT_WEB_PUSH_SETTINGS: WebPushSettings = {
  enabled: true,
  appointmentBooked: true,
  appointmentUpdated: true,
  appointmentCanceled: true,
  appointmentReschedule: true,
  discountAndOffers: true,
  walletTransactions: true,
};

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
