export interface WebPushVariableButton {
  key: string;
  label: string;
  sample: string;
}

export interface DefaultWebPushCategory {
  key: string;
  title: string;
  description: string;
  sortOrder: number;
  buttons: WebPushVariableButton[];
}

export const DEFAULT_WEB_PUSH_CATEGORIES: DefaultWebPushCategory[] = [
  {
    key: "APPOINTMENT_BOOKED",
    title: "ثبت نوبت",
    description: "اطلاع‌رسانی هنگام ثبت نوبت جدید توسط پذیرش، پرتال یا نوبت‌دهی آنلاین",
    sortOrder: 1,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "لیزر موهای زائد" },
      { key: "date", label: "تاریخ نوبت", sample: "۱۴۰۵/۰۲/۲۰" },
      { key: "time", label: "ساعت نوبت", sample: "۱۶:۳۰" },
    ],
  },
  {
    key: "APPOINTMENT_EDITED",
    title: "ویرایش نوبت",
    description: "اطلاع‌رسانی هنگام تایید یا تغییر زمان نوبت توسط کلینیک",
    sortOrder: 2,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "تزریق بوتاکس" },
      { key: "date", label: "تاریخ جدید", sample: "۱۴۰۵/۰۲/۲۲" },
      { key: "time", label: "ساعت جدید", sample: "۱۸:۰۰" },
    ],
  },
  {
    key: "APPOINTMENT_CANCELED",
    title: "حذف و لغو نوبت",
    description: "اطلاع‌رسانی هنگام لغو شدن نوبت از سمت کلینیک",
    sortOrder: 3,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "فیشیال تخصصی" },
      { key: "date", label: "تاریخ نوبت", sample: "۱۴۰۵/۰۲/۲۰" },
      { key: "time", label: "ساعت نوبت", sample: "۱۶:۳۰" },
    ],
  },
  {
    key: "APPOINTMENT_REMINDER",
    title: "یادآوری نوبت",
    description: "ارسال یادآور خودکار چند ساعت قبل از زمان نوبت",
    sortOrder: 4,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "هایفوتراپی" },
      { key: "date", label: "تاریخ نوبت", sample: "فردا" },
      { key: "time", label: "ساعت نوبت", sample: "۱۱:۰۰" },
    ],
  },
  {
    key: "SERVICE_REGISTERED",
    title: "ثبت سرویس",
    description: "اطلاع‌رسانی پس از ثبت خدمت انجام‌شده در پرونده مراجع",
    sortOrder: 5,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "مزوتراپی" },
      { key: "amount", label: "مبلغ (تومان)", sample: "۲,۵۰۰,۰۰۰" },
    ],
  },
  {
    key: "PAYMENT",
    title: "پرداختی",
    description: "اطلاع‌رسانی ثبت پرداخت یا تسویه فاکتور",
    sortOrder: 6,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "amount", label: "مبلغ پرداختی", sample: "۱,۸۰۰,۰۰۰" },
    ],
  },
  {
    key: "FILE_REGISTERED",
    title: "ثبت پرونده",
    description: "پیام خوش‌آمدگویی هنگام ایجاد پرونده جدید برای مراجع",
    sortOrder: 7,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
    ],
  },
  {
    key: "DISCOUNT_CODE",
    title: "کد تخفیف و آفرها",
    description: "اطلاع‌رسانی کد تخفیف اختصاصی یا جشنواره جدید کلینیک",
    sortOrder: 8,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "discountTitle", label: "عنوان تخفیف", sample: "تخفیف بهاره" },
      { key: "discountCode", label: "کد تخفیف", sample: "SPRING20" },
      { key: "discountValue", label: "مقدار تخفیف", sample: "۲۰٪" },
    ],
  },
  {
    key: "WALLET_INCREASED",
    title: "پیام افزایش کیف پول",
    description: "اطلاع‌رسانی هنگام شارژ کیف پول، کش‌بک یا پاداش تکمیل پروفایل",
    sortOrder: 9,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "amount", label: "مبلغ شارژ", sample: "۲۵۰,۰۰۰" },
      { key: "balance", label: "موجودی فعلی", sample: "۵۰۰,۰۰۰" },
    ],
  },
  {
    key: "WALLET_DECREASED",
    title: "پیام کاهش کیف پول",
    description: "اطلاع‌رسانی هنگام کسر از کیف پول بابت پرداخت فاکتور",
    sortOrder: 10,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "amount", label: "مبلغ کسر شده", sample: "۱۵۰,۰۰۰" },
      { key: "balance", label: "موجودی باقی‌مانده", sample: "۳۵۰,۰۰۰" },
    ],
  },
  {
    key: "BIRTHDAY",
    title: "تبریک روز تولد",
    description: "ارسال پیام تبریک خودکار در روز تولد مراجع",
    sortOrder: 11,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
    ],
  },
  {
    key: "SURVEY",
    title: "نظرسنجی",
    description: "درخواست ثبت نظر و امتیاز پس از دریافت خدمت",
    sortOrder: 12,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "بوتاکس" },
    ],
  },
  {
    key: "CARE_MESSAGE",
    title: "پیام‌های مراقبتی",
    description: "الگوهای آماده مراقبت قبل و بعد از ویزیت",
    sortOrder: 13,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      { key: "serviceTitle", label: "نام خدمت", sample: "بوتاکس" },
    ],
  },
  {
    key: "BULK_MESSAGE",
    title: "پیام‌های انبوه",
    description: "الگوهای تاییدشده برای ارسال اعلان‌های گروهی",
    sortOrder: 14,
    buttons: [
      { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
      { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
    ],
  },
];

export function renderWebPushTemplate(
  template: string,
  variables: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const val = variables[key];
    if (val === undefined || val === null || val === "") return match;
    return String(val);
  });
}
