import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { prisma } from "@/lib/core/prisma";
import {
  hasPermission,
  buildProvidedServiceScopeFilter,
  buildServiceScopeFilter,
  type StaffAccessProfile,
} from "@/lib/permissions";
import { findBestMatches, normalizePersianText } from "@/lib/ai/fuzzy-match";
import { calculateInvoiceFinancials } from "@/lib/domain/accounting/invoice-calculator";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  isValidIranPhone,
  normalizeIranPhone,
} from "@/lib/localization/iranian-mobile";
import { formatDate, toShamsi } from "@/lib/localization/persian-date";

export interface ClinicToolContext {
  clinicId: string;
  clinicUserId: string;
  clinicUser: StaffAccessProfile;
}

export type PaymentMethodType =
  | "CASH"
  | "POS"
  | "CARD_TO_CARD"
  | "WALLET"
  | "CREDIT";

export interface DraftPaymentItem {
  paymentMethod: PaymentMethodType;
  amount: number;
  terminalId?: string;
  terminalName?: string;
  creditProviderId?: string;
  creditProviderTitle?: string;
  creditClientFee?: number;
  creditTotalCharge?: number;
}

export interface DraftServiceConsumable {
  uid: string;
  clinicProductId: string;
  productName: string;
  unit: string;
  quantity: number;
  sellingPrice: number;
  availableStock: number;
  isDefault: boolean;
  sourceLabel: "دیفالت خدمت" | "دیفالت زیرسرویس" | "اضافی";
}

export interface DraftServiceLineItem {
  uid: string;
  serviceId: string;
  serviceTitle: string;
  subServiceId: string;
  subServiceTitle: string;
  taxEnabled: boolean;
  finalPrice: number;
  therapistId?: string;
  therapistName?: string;
  attributes: { key: string; value: string }[];
  consumables: DraftServiceConsumable[];
}

export type DraftAction =
  | {
      type: "CREATE_CLIENT";
      title: string;
      summary: string;
      payload: {
        fullName: string;
        nickname?: string;
        gender: "FEMALE" | "MALE";
        phone: string;
        noPhone: boolean;
        nationalId?: string;
        noNationalId: boolean;
        birthDate?: string; // ISO YYYY-MM-DDTHH:mm:ss.sssZ (midday UTC)
        birthDateJalali?: string;
        birthDateWarning?: string;
        referralSource?: string;
        referrerType: "CLIENT" | "STAFF" | "NONE";
        referrerId?: string;
        referrerLabel?: string;
        notes?: string;
      };
    }
  | {
      type: "CREATE_SERVICE";
      title: string;
      summary: string;
      payload: {
        clientId: string;
        clientName: string;
        services: DraftServiceLineItem[];
        servicesSum: number;
        consumablesSellSum: number;
        subTotal: number;
        discountAmount: number;
        discountReason?: string;
        extraChargeAmount: number;
        extraChargeReason?: string;
        depositAmount: number;
        depositServiceTitle?: string;
        applyTax: boolean;
        taxAmount: number;
        creditFeeTotal: number;
        invoiceFinalTotal: number;
        paidSum: number;
        remaining: number;
        validationError?: string | null;
        description?: string;
        payments: DraftPaymentItem[];
      };
    }
  | {
      type: "CREATE_PRODUCT";
      title: string;
      summary: string;
      payload: {
        id?: string;
        name: string;
        code?: string;
        unit: string;
        packageUnit?: string;
        unitsPerPackage: number;
        alertThreshold: number;
      };
    }
  | {
      type: "STOCK_IN";
      title: string;
      summary: string;
      payload: {
        clinicProductId: string;
        productName: string;
        unit: string;
        packageUnit?: string;
        unitsPerPackage: number;
        unsettledDeficit: number;
        entryMode: "UNIT" | "PACKAGE";
        quantity: number;
        purchasePrice: number;
        purchasePriceMissing?: boolean;
        sellingPrice?: number;
        expirationDate?: string;
        expirationDateJalali?: string;
        expirationDateWarning?: string;
        exclusiveSubServiceId?: string;
        exclusiveSubServiceLabel?: string;
        exclusiveTherapistId?: string;
        exclusiveTherapistName?: string;
      };
    }
  | {
      type: "STOCK_OUT";
      title: string;
      summary: string;
      payload: {
        clinicProductId: string;
        productName: string;
        unit: string;
        availableStock: number;
        quantity: number;
        conversionNote?: string;
        estimatedUnitCost: number;
        sellingPrice?: number;
        reason: string;
      };
    };

export interface ToolExecutionResult {
  data: unknown;
  draftAction?: DraftAction;
}

function roundQty(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function parseAttributes(raw: unknown): { key: string; value: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { key?: unknown; value?: unknown } =>
        typeof item === "object" && item !== null
    )
    .map((item) => ({
      key: String(item.key ?? ""),
      value: String(item.value ?? ""),
    }))
    .filter((item) => item.key !== "");
}

/**
 * نرمال‌سازی سخت‌گیرانه برای تشخیص هم‌نام واقعی مراجع یا کالای تکراری
 */
function normalizeForHomonym(input: string): string {
  return normalizePersianText(input)
    .replace(/^(?:(?:سرکار|جناب)\s+)?(?:خانم|آقای|اقای|دکتر|مهندس)\s+/i, "")
    .replace(/^(?:خانم|آقای|اقای|دکتر|مهندس)\s+/i, "")
    .replace(/[آأإ]/g, "ا")
    .replace(/\s+/g, "");
}

/**
 * محاسبه بازه زمانی دقیق روزهای اخیر در منطقه زمانی تهران (+03:30 بدون DST)
 */
function getTehranDayRange(daysBack: number): { gte: Date; lte: Date } {
  const tehranOffsetMs = 3.5 * 60 * 60 * 1000;
  const tehranNow = new Date(Date.now() + tehranOffsetMs);
  const startTehranMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate() - (daysBack - 1),
    0,
    0,
    0,
    0
  );
  const endTehranMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return {
    gte: new Date(startTehranMs - tehranOffsetMs),
    lte: new Date(endTehranMs - tehranOffsetMs),
  };
}

/**
 * اعتبارسنجی استاندارد کد ملی ۱۰ رقمی ایران (بررسی رقم کنترل)
 */
function isValidIranNationalId(raw: string): boolean {
  const code = normalizePersianDigits(raw).replace(/\D/g, "");
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;

  const check = Number(code[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(code[i]) * (10 - i);
  }
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

/**
 * تبدیل تاریخ شمسی یا میلادی به ISO ساعت ۱۲ UTC با اعتبارسنجی بازگشت‌پذیر
 */
function parseJalaliOrIsoDate(
  raw?: string,
  options: { allowFuture?: boolean; minYear?: number; maxYear?: number } = {}
): { iso: string; jalali: string } | null {
  if (!raw) return null;
  const clean = normalizePersianDigits(raw).trim();
  if (!clean) return null;

  const match = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (!match) return null;

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  const allowFuture = options.allowFuture ?? false;
  const minYear = options.minYear ?? 1940;
  const maxYear = options.maxYear ?? 2100;

  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  if (y >= 1900 && y <= 2100) {
    if (y < minYear || y > maxYear) return null;
    const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    if (
      Number.isNaN(dateObj.getTime()) ||
      dateObj.getUTCFullYear() !== y ||
      dateObj.getUTCMonth() !== m - 1 ||
      dateObj.getUTCDate() !== d ||
      (!allowFuture && dateObj.getTime() > endOfToday.getTime())
    ) {
      return null;
    }
    const sh = toShamsi(dateObj);
    const jalali = `${sh.year}/${String(sh.month).padStart(2, "0")}/${String(sh.day).padStart(2, "0")}`;
    return { iso: dateObj.toISOString(), jalali };
  }

  if (y < 1300 || y > 1450) return null;
  const jy = y - 979;
  const jm = m - 1;
  const jd = d - 1;

  let jDayNo =
    365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4);
  for (let i = 0; i < jm; ++i) {
    jDayNo += i < 6 ? 31 : 30;
  }
  jDayNo += jd;

  let gDayNo = jDayNo + 79;
  let gy = 1600 + 400 * Math.floor(gDayNo / 146097);
  gDayNo %= 146097;

  let leap = true;
  if (gDayNo >= 36525) {
    gDayNo--;
    gy += 100 * Math.floor(gDayNo / 36524);
    gDayNo %= 36524;
    if (gDayNo >= 365) gDayNo++;
    else leap = false;
  }

  gy += 4 * Math.floor(gDayNo / 1461);
  gDayNo %= 1461;

  if (gDayNo >= 366) {
    leap = false;
    gDayNo--;
    gy += Math.floor(gDayNo / 365);
    gDayNo %= 365;
  }

  const gDaysInMonth = [
    31,
    leap ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gm = 0;
  while (gm < 12 && gDayNo >= gDaysInMonth[gm]) {
    gDayNo -= gDaysInMonth[gm];
    gm++;
  }
  const gd = gDayNo + 1;

  if (gy < minYear || gy > maxYear) return null;
  const dateObj = new Date(Date.UTC(gy, gm, gd, 12, 0, 0));
  if (
    Number.isNaN(dateObj.getTime()) ||
    (!allowFuture && dateObj.getTime() > endOfToday.getTime())
  ) {
    return null;
  }

  const roundTrip = toShamsi(dateObj);
  if (roundTrip.year !== y || roundTrip.month !== m || roundTrip.day !== d) {
    return null;
  }

  const jalali = `${y}/${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}`;
  return { iso: dateObj.toISOString(), jalali };
}

export const CLINIC_INTERNAL_TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description:
        "جستجوی هوشمند (حتی با غلط املایی صوتی) در مراجعین کلینیک بر اساس نام، شماره موبایل یا شماره پرونده.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "نام، نام خانوادگی، شماره موبایل یا شماره پرونده",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_financial_summary",
      description:
        "دریافت گزارش مالی شامل تعداد فاکتورها، مجموع درآمد، مبلغ پرداخت‌شده و سود خالص کلینیک در یک بازه زمانی.",
      parameters: {
        type: "object",
        properties: {
          daysBack: {
            type: "number",
            description:
              "تعداد روزهای گذشته (1 برای امروز، 7 هفته، 30 ماه). پیش‌فرض 30.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_inventory_products",
      description:
        "جستجو و استعلام موجودی کالاهای انبار کلینیک (نام، کد، موجودی به واحد مصرف و بسته، نقطه هشدار، وضعیت، نزدیک‌ترین تاریخ انقضا و کسری تسویه‌نشده).",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "نام یا کد کالا. اگر خالی باشد لیست خلاصه کالاهای انبار برگردانده می‌شود.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_low_stock_products",
      description:
        "دریافت لیست کالاهای تمام‌شده (موجودی صفر) و رو به اتمام (موجودی کمتر یا مساوی نقطه هشدار) در انبار کلینیک.",
      parameters: {
        type: "object",
        properties: {
          filter: {
            type: "string",
            enum: ["ALL", "OUT_OF_STOCK", "LOW_ONLY"],
            description:
              "ALL=هر دو دسته (پیش‌فرض)، OUT_OF_STOCK=فقط تمام‌شده‌ها (صفر)، LOW_ONLY=فقط نزدیک به اتمام (بیشتر از صفر).",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_inventory_sales_report",
      description:
        "گزارش مالی فروش و مصرف کالاهای انبار (تفکیک هزینه کالاهای مصرفی بدون قیمت فروش، فروش ناخالص و سود خالص فروش کالاها) با قابلیت فیلتر تاریخ، کالا، خدمت و پرسنل.",
      parameters: {
        type: "object",
        properties: {
          daysBack: {
            type: "number",
            description:
              "تعداد روزهای اخیر (1 برای امروز، 7 برای هفته اخیر، 30 برای ماه اخیر). پیش‌فرض 30.",
          },
          fromJalali: {
            type: "string",
            description: "تاریخ شروع شمسی (اختیاری) مثل 1405/09/01",
          },
          toJalali: {
            type: "string",
            description: "تاریخ پایان شمسی (اختیاری) مثل 1405/09/30",
          },
          productQuery: {
            type: "string",
            description: "فیلتر بر اساس نام یا کد کالا (اختیاری)",
          },
          serviceQuery: {
            type: "string",
            description: "فیلتر بر اساس دسته‌بندی خدمت مرتبط (اختیاری)",
          },
          staffQuery: {
            type: "string",
            description: "فیلتر بر اساس نام پرسنل یا درمانگر (اختیاری)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_inventory_service_usage",
      description:
        "گزارش کالاهای مصرفی کسر شده در خدمات مراجعین (مجموع مصرف هر کالا + آخرین ردیف‌های مصرف به تفکیک خدمت، مراجع و درمانگر).",
      parameters: {
        type: "object",
        properties: {
          daysBack: {
            type: "number",
            description: "تعداد روزهای اخیر (پیش‌فرض 30).",
          },
          productQuery: {
            type: "string",
            description: "نام کالا (اختیاری)",
          },
          serviceQuery: {
            type: "string",
            description: "نام خدمت یا دسته‌بندی (اختیاری)",
          },
          staffQuery: {
            type: "string",
            description: "نام درمانگر (اختیاری)",
          },
          clientQuery: {
            type: "string",
            description: "نام مراجع (اختیاری)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_create_product",
      description:
        "آماده‌سازی پیش‌نویس تعریف کالای جدید یا ویرایش کالای موجود در انبار کلینیک (با واحد مصرف، واحد بسته‌بندی، تعداد در بسته و نقطه هشدار). فقط کارت تایید می‌سازد.",
      parameters: {
        type: "object",
        properties: {
          mode: {
            type: "string",
            enum: ["CREATE", "UPDATE"],
            description:
              "CREATE برای تعریف کالای جدید (پیش‌فرض)، UPDATE برای ویرایش کالای موجود.",
          },
          existingProductQuery: {
            type: "string",
            description: "در حالت UPDATE، نام یا کد کالایی که باید ویرایش شود.",
          },
          name: {
            type: "string",
            description:
              "نام کالا / مصرفی (مثلا ژل eptq، بوتاکس مصپورت، رول روتختی)",
          },
          code: {
            type: "string",
            description: "کد کالا (اختیاری)",
          },
          unit: {
            type: "string",
            description: "واحد مصرف در خدمت (مثلا سرنگ، عدد، سی‌سی، برش)",
          },
          packageUnit: {
            type: "string",
            description: "واحد بسته‌بندی/خرید (اختیاری، مثلا جعبه، رول، پک)",
          },
          unitsPerPackage: {
            type: "number",
            description: "تعداد واحد مصرف داخل هر بسته (فقط وقتی packageUnit دارد)",
          },
          alertThreshold: {
            type: "number",
            description: "نقطه هشدار اتمام موجودی بر اساس واحد مصرف (پیش‌فرض 5)",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_stock_in",
      description:
        "آماده‌سازی پیش‌نویس ورود / شارژ کالا به انبار (ثبت بچ جدید، پشتیبانی از بسته یا واحد مصرف، قیمت خرید/فروش، تاریخ انقضا و تخصیص اختیاری به زیرسرویس یا درمانگر).",
      parameters: {
        type: "object",
        properties: {
          productQuery: {
            type: "string",
            description: "نام یا کد کالا در انبار",
          },
          entryMode: {
            type: "string",
            enum: ["PACKAGE", "UNIT"],
            description:
              "PACKAGE اگر کاربر بر اساس بسته/جعبه/رول/پک گفت، UNIT اگر بر اساس واحد مصرف (سرنگ/عدد/سی‌سی/برش) گفت.",
          },
          quantity: {
            type: "number",
            description: "تعداد ورودی بر اساس entryMode",
          },
          purchasePrice: {
            type: "number",
            description:
              "قیمت خرید هر واحد یا هر بسته به تومان کامل (نه جمع کل فاکتور! اگر کاربر جمع کل گفت، قبل از ارسال بر تعداد تقسیم کن).",
          },
          sellingPrice: {
            type: "number",
            description:
              "قیمت فروش اختیاری هر واحد یا هر بسته به تومان کامل (فقط اگر کالا برای فروش مستقیم هم باشد).",
          },
          expirationDateJalali: {
            type: "string",
            description:
              "تاریخ انقضای شمسی با فرمت YYYY/MM/DD مثل 1407/06/30 (اختیاری)",
          },
          exclusiveSubServiceQuery: {
            type: "string",
            description:
              "نام زیرسرویس خاص در صورت تخصیص اختصاصی این بچ (اختیاری)",
          },
          exclusiveTherapistQuery: {
            type: "string",
            description:
              "نام درمانگر خاص در صورت تخصیص اختصاصی این بچ (اختیاری)",
          },
        },
        required: ["productQuery", "quantity"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_stock_out",
      description:
        "آماده‌سازی پیش‌نویس خروج دستی / کسر از موجودی کالا (مصرف داخلی، ضایعات یا فروش مستقیم) بر اساس نزدیک‌ترین تاریخ انقضا (FEFO/FIFO).",
      parameters: {
        type: "object",
        properties: {
          productQuery: {
            type: "string",
            description: "نام یا کد کالا در انبار",
          },
          entryMode: {
            type: "string",
            enum: ["UNIT", "PACKAGE"],
            description:
              "UNIT برای واحد مصرف (پیش‌فرض)، PACKAGE اگر کاربر مقدار خروج را به تعداد جعبه/رول/بسته گفت.",
          },
          quantity: {
            type: "number",
            description: "مقدار خروجی",
          },
          sellingPrice: {
            type: "number",
            description:
              "قیمت فروش هر واحد (یا هر بسته اگر entryMode برابر PACKAGE باشد) به تومان کامل — فقط در صورت فروش مستقیم.",
          },
          reason: {
            type: "string",
            description: "علت خروج مثل ضایعات، مصرف عمومی کلینیک، فروش مستقیم...",
          },
        },
        required: ["productQuery", "quantity"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_today_appointments",
      description: "دریافت لیست نوبت‌های ثبت‌شده برای امروز یا فردا در کلینیک.",
      parameters: {
        type: "object",
        properties: {
          dayOffset: {
            type: "number",
            description: "0 برای امروز، 1 برای فردا. پیش‌فرض 0.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_create_client",
      description:
        "آماده‌سازی پیش‌نویس ثبت پرونده جدید مراجع با بررسی دقیق هم‌نام (برای دریافت فقط اسم مستعار در صورت وجود مراجع هم‌نام)، اعتبارسنجی موبایل و کد ملی، تاریخ تولد، معرف و توضیحات.",
      parameters: {
        type: "object",
        properties: {
          fullName: {
            type: "string",
            description: "نام و نام خانوادگی کامل مراجع",
          },
          nickname: {
            type: "string",
            description:
              "اسم مستعار — فقط وقتی کاربر خودش صراحتا گفته باشد پر کن و هرگز از خودت حدس نزن.",
          },
          gender: {
            type: "string",
            enum: ["FEMALE", "MALE"],
            description: "جنسیت مراجع (FEMALE یا MALE)",
          },
          phone: {
            type: "string",
            description: "شماره موبایل ۱۱ رقمی ایران (مثلا 09121234567)",
          },
          noPhone: {
            type: "boolean",
            description: "اگر کاربر صراحتا گفت شماره موبایل ندارد true بگذار",
          },
          nationalId: {
            type: "string",
            description: "کد ملی ۱۰ رقمی ایران",
          },
          noNationalId: {
            type: "boolean",
            description: "اگر کاربر کد ملی نداد یا گفت فاقد کد ملی است true بگذار",
          },
          birthDateJalali: {
            type: "string",
            description:
              "تاریخ تولد شمسی با فرمت YYYY/MM/DD مثل 1375/05/12 (اگر کاربر اشاره کرد حتی اگر ناقص یا مبهم بود همان مقدار را بفرست تا در تقویم کارت اصلاح شود)",
          },
          referrerQuery: {
            type: "string",
            description:
              "نام شخص معرف (پرسنل یا مراجع دیگر) یا نحوه آشنایی (مثلا اینستاگرام، گوگل)",
          },
          notes: {
            type: "string",
            description: "توضیحات یا یادداشت پرونده",
          },
        },
        required: ["fullName"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_create_service",
      description:
        "آماده‌سازی پیش‌نویس ثبت یک یا چند خدمت/زیرسرویس هم‌زمان در یک فاکتور برای مراجع، همراه با افزودن خودکار مصرفی‌های پیش‌فرض هر خدمت و زیرسرویس، افزودن مصرفی‌های اضافی ذکرشده، تخفیف، اضافه‌دریافتی، بیعانه و پرداخت‌های تک‌مرحله‌ای یا ترکیبی (نقد، کارتخوان، کارت‌به‌کارت، کیف پول، اعتباری/اسنپ‌پی) با محاسبه خودکار کارمزد و مالیات.",
      parameters: {
        type: "object",
        properties: {
          clientQuery: {
            type: "string",
            description: "نام، شماره موبایل یا شماره پرونده مراجع",
          },
          services: {
            type: "array",
            description:
              "لیست خدمات/زیرسرویس‌های انجام‌شده در این فاکتور (برای یک خدمت آرایه ۱ عضوی و برای چند خدمت هم‌زمان همه را در همین آرایه بفرست). مصرفی‌های دیفالت هر خدمت و زیرسرویس به‌صورت خودکار توسط سیستم لود می‌شوند.",
            items: {
              type: "object",
              properties: {
                serviceQuery: {
                  type: "string",
                  description:
                    "نام خدمت یا زیرسرویس انجام‌شده (مثلا بوتاکس، لیزر دست، فیلر لب)",
                },
                customPrice: {
                  type: "number",
                  description:
                    "مبلغ دلخواه این زیرسرویس به تومان کامل (فقط اگر کاربر قیمت خاصی برای این خدمت گفت؛ در غیر این صورت خالی بگذار تا قیمت پیش‌فرض سرویس خوانده شود)",
                },
                therapistQuery: {
                  type: "string",
                  description:
                    "نام درمانگر اختصاصی این خدمت در صورت متفاوت بودن با درمانگر کلی",
                },
                extraConsumables: {
                  type: "array",
                  description:
                    "مصرفی‌های اضافی که کاربر صراحتا برای این خدمت ذکر کرده (مصرفی‌های دیفالت خودکار اضافه می‌شوند و نیازی به تکرار آن‌ها نیست).",
                  items: {
                    type: "object",
                    properties: {
                      productQuery: {
                        type: "string",
                        description: "نام یا کد کالای مصرفی اضافی در انبار",
                      },
                      quantity: {
                        type: "number",
                        description: "تعداد مصرفی اضافی (پیش‌فرض 1)",
                      },
                      entryMode: {
                        type: "string",
                        enum: ["UNIT", "PACKAGE"],
                        description:
                          "UNIT برای واحد مصرف (پیش‌فرض)، PACKAGE اگر کاربر به بسته/جعبه/رول اشاره کرد.",
                      },
                      sellingPrice: {
                        type: "number",
                        description:
                          "قیمت فروش هر واحد به تومان کامل (فقط اگر کاربر قیمت فروش خاصی برای این کالا گفت؛ در غیر این صورت خالی بگذار تا قیمت فروش پیش‌فرض انبار اعمال شود).",
                      },
                    },
                    required: ["productQuery"],
                  },
                },
              },
              required: ["serviceQuery"],
            },
          },
          serviceQuery: {
            type: "string",
            description:
              "نام خدمت (فقط برای سازگاری تک‌خدمتی؛ ترجیحاً همیشه از آرایه services استفاده کن)",
          },
          therapistQuery: {
            type: "string",
            description: "نام پزشک یا اپراتور انجام‌دهنده کلی فاکتور در صورت ذکر شدن",
          },
          customPrice: {
            type: "number",
            description:
              "مبلغ کل دلخواه در حالت تک‌خدمتی (فقط اگر کاربر قیمت خاصی گفت)",
          },
          extraConsumables: {
            type: "array",
            description:
              "مصرفی‌های اضافی کلی فاکتور که به یک خدمت خاص محدود نشده‌اند (مصرفی‌های دیفالت خودکار توسط سیستم اضافه می‌شوند).",
            items: {
              type: "object",
              properties: {
                productQuery: {
                  type: "string",
                  description: "نام یا کد کالای مصرفی اضافی در انبار",
                },
                quantity: {
                  type: "number",
                  description: "تعداد مصرفی اضافی (پیش‌فرض 1)",
                },
                entryMode: {
                  type: "string",
                  enum: ["UNIT", "PACKAGE"],
                  description:
                    "UNIT برای واحد مصرف (پیش‌فرض)، PACKAGE اگر کاربر به بسته/جعبه/رول اشاره کرد.",
                },
                sellingPrice: {
                  type: "number",
                  description:
                    "قیمت فروش هر واحد به تومان کامل (اختیاری؛ در صورت خالی بودن از بچ انبار خوانده می‌شود).",
                },
              },
              required: ["productQuery"],
            },
          },
          discountAmount: {
            type: "number",
            description: "مبلغ تخفیف کل فاکتور به تومان کامل در صورت ذکر شدن",
          },
          discountReason: { type: "string", description: "دلیل تخفیف" },
          extraChargeAmount: {
            type: "number",
            description: "مبلغ اضافه‌دریافتی / هزینه جانبی به تومان کامل",
          },
          extraChargeReason: { type: "string", description: "دلیل اضافه‌دریافتی" },
          depositAmount: {
            type: "number",
            description:
              "مبلغ بیعانه برای شارژ کیف پول مراجع به تومان کامل در صورت ذکر شدن",
          },
          applyTax: {
            type: "boolean",
            description: "آیا مالیات بر ارزش افزوده اعمال شود؟",
          },
          description: { type: "string", description: "توضیحات تکمیلی" },
          payments: {
            type: "array",
            description: "لیست پرداخت‌های انجام‌شده توسط مراجع",
            items: {
              type: "object",
              properties: {
                method: {
                  type: "string",
                  enum: ["CASH", "POS", "CARD_TO_CARD", "WALLET", "CREDIT"],
                  description:
                    "CASH=نقد، POS=کارتخوان، CARD_TO_CARD=کارت به کارت، WALLET=کیف پول، CREDIT=اعتباری/اسنپ‌پی/ازکی‌وام/تارا",
                },
                amount: {
                  type: "number",
                  description:
                    "مبلغ این بخش به تومان کامل. اگر کاربر گفت 'بقیه'، 0 بگذار و isRemainder را true کن.",
                },
                isRemainder: {
                  type: "boolean",
                  description:
                    "اگر کاربر گفت 'بقیه رو با ... داد' این فیلد true باشد تا سیستم خودکار باقی‌مانده را محاسبه کند.",
                },
                providerOrTerminalQuery: {
                  type: "string",
                  description:
                    "نام دستگاه کارتخوان/بانک (مثل ملت، سامان) برای POS یا نام سرویس اعتباری (مثل اسنپ پی، تارا) برای CREDIT",
                },
              },
              required: ["method"],
            },
          },
        },
        required: ["clientQuery"],
      },
    },
  },
];

async function findHomonymClients(clinicId: string, fullName: string) {
  const targetKey = normalizeForHomonym(fullName);
  if (!targetKey) return [];

  const clients = await prisma.client.findMany({
    where: { clinicId },
    select: {
      id: true,
      fullName: true,
      nickname: true,
      fileNumber: true,
      user: { select: { fullName: true } },
    },
  });

  return clients.filter((c) => {
    const clientName = c.fullName || c.user.fullName || "";
    return normalizeForHomonym(clientName) === targetKey;
  });
}

async function fuzzyFindClients(clinicId: string, query: string) {
  const normalized = normalizePersianText(query);
  const numericFileNumber = /^\d+$/.test(normalized)
    ? Number(normalized)
    : undefined;

  const exactMatches = await prisma.client.findMany({
    where: {
      clinicId,
      OR: [
        { fullName: { contains: normalized, mode: "insensitive" } },
        { user: { fullName: { contains: normalized, mode: "insensitive" } } },
        { user: { phone: { contains: normalized } } },
        ...(numericFileNumber ? [{ fileNumber: numericFileNumber }] : []),
      ],
    },
    take: 5,
    select: {
      id: true,
      fullName: true,
      fileNumber: true,
      walletBalance: true,
      user: { select: { fullName: true, phone: true } },
      _count: { select: { providedServices: true, appointments: true } },
    },
  });

  if (exactMatches.length > 0) {
    return exactMatches.map((c) => ({ item: c, score: 1 }));
  }

  const allClients = await prisma.client.findMany({
    where: { clinicId },
    orderBy: { updatedAt: "desc" },
    take: 1500,
    select: {
      id: true,
      fullName: true,
      fileNumber: true,
      walletBalance: true,
      user: { select: { fullName: true, phone: true } },
      _count: { select: { providedServices: true, appointments: true } },
    },
  });

  return findBestMatches(
    query,
    allClients,
    (c) => `${c.fullName || c.user.fullName || ""} ${c.user.phone}`,
    0.58,
    5
  );
}

async function fetchProductsWithBatches(clinicId: string) {
  const [products, unsettledGrouped] = await Promise.all([
    prisma.clinicProduct.findMany({
      where: { clinicId },
      include: {
        batches: {
          where: { quantity: { gt: 0 } },
          orderBy: [
            { expirationDate: { sort: "asc", nulls: "last" } },
            { createdAt: "asc" },
          ],
          select: {
            quantity: true,
            purchasePrice: true,
            sellingPrice: true,
            expirationDate: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.usedConsumable.groupBy({
      by: ["clinicProductId"],
      where: {
        productBatchId: null,
        quantity: { gt: 0 },
        clinicProduct: { clinicId },
      },
      _sum: { quantity: true },
    }),
  ]);

  const deficitMap = new Map<string, number>(
    unsettledGrouped.map((g) => [g.clinicProductId, roundQty(g._sum.quantity ?? 0)])
  );

  return products.map((p) => {
    const totalStock = roundQty(p.batches.reduce((s, b) => s + b.quantity, 0));
    const nearestExp = p.batches.find((b) => b.expirationDate)?.expirationDate;
    return {
      ...p,
      totalStock,
      unsettledDeficit: deficitMap.get(p.id) ?? 0,
      nearestExpirationJalali: nearestExp
        ? formatDate(nearestExp, "yyyy/MM/dd", { calendarType: "shamsi" })
        : null,
    };
  });
}

export async function executeClinicTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  switch (name) {
    case "search_clients": {
      if (!hasPermission(ctx.clinicUser, "patients.view")) {
        return {
          data: {
            error: "شما مجوز مشاهده پرونده مراجعین (patients.view) را ندارید.",
          },
        };
      }
      const query = String(args.query || "").trim();
      if (!query) return { data: { clients: [] } };

      const matched = await fuzzyFindClients(ctx.clinicId, query);

      return {
        data: {
          clients: matched.map(({ item: c, score }) => ({
            id: c.id,
            fullName: c.fullName || c.user.fullName || "بدون نام",
            phone: c.user.phone,
            fileNumber: c.fileNumber,
            walletBalanceToman: c.walletBalance,
            totalServices: c._count.providedServices,
            totalAppointments: c._count.appointments,
            matchConfidence: Math.round(score * 100),
          })),
        },
      };
    }

    case "get_financial_summary": {
      if (!hasPermission(ctx.clinicUser, "finance.visit_report")) {
        return {
          data: {
            error:
              "شما مجوز مشاهده گزارش مالی (finance.visit_report) را ندارید.",
          },
        };
      }
      const daysBack = Math.min(Math.max(Number(args.daysBack || 30), 1), 365);
      const range = getTehranDayRange(daysBack);
      const scopeFilter = buildProvidedServiceScopeFilter(ctx.clinicUser);

      const [invoiceAgg, serviceAgg] = await Promise.all([
        prisma.invoice.aggregate({
          where: { clinicId: ctx.clinicId, createdAt: range },
          _count: { id: true },
          _sum: { totalAmount: true, paidAmount: true, discountAmount: true },
        }),
        prisma.providedService.aggregate({
          where: {
            client: { clinicId: ctx.clinicId },
            performedAt: range,
            ...scopeFilter,
          },
          _count: { id: true },
          _sum: { finalPrice: true, clinicNetProfit: true },
        }),
      ]);

      return {
        data: {
          daysBack,
          invoicesCount: invoiceAgg._count.id,
          totalInvoicedToman: invoiceAgg._sum.totalAmount || 0,
          totalPaidToman: invoiceAgg._sum.paidAmount || 0,
          totalDiscountToman: invoiceAgg._sum.discountAmount || 0,
          providedServicesCount: serviceAgg._count.id,
          servicesRevenueToman: serviceAgg._sum.finalPrice || 0,
          clinicNetProfitToman: serviceAgg._sum.clinicNetProfit || 0,
        },
      };
    }

    case "search_inventory_products": {
      if (
        !hasPermission(ctx.clinicUser, "tools.inventory_view") &&
        !hasPermission(ctx.clinicUser, "finance.inventory")
      ) {
        return { data: { error: "شما مجوز مشاهده موجودی انبار را ندارید." } };
      }

      const query = String(args.query || "").trim();
      const allProducts = await fetchProductsWithBatches(ctx.clinicId);

      const selected = query
        ? findBestMatches(
            query,
            allProducts,
            (p) => `${p.name} ${p.code || ""}`,
            0.45,
            10
          ).map((m) => m.item)
        : allProducts.slice(0, 20);

      return {
        data: {
          totalClinicProducts: allProducts.length,
          matchedCount: selected.length,
          products: selected.map((p) => {
            const hasPkg = Boolean(p.packageUnit && p.unitsPerPackage > 1);
            return {
              id: p.id,
              name: p.name,
              code: p.code,
              unit: p.unit,
              packageUnit: p.packageUnit,
              unitsPerPackage: p.unitsPerPackage,
              totalStock: p.totalStock,
              fullPackages:
                hasPkg && p.totalStock > 0
                  ? Math.floor(p.totalStock / p.unitsPerPackage)
                  : 0,
              alertThreshold: p.alertThreshold,
              status:
                p.totalStock <= 0
                  ? "اتمام موجودی"
                  : p.totalStock <= p.alertThreshold
                  ? "رو به اتمام"
                  : "موجود",
              unsettledDeficit: p.unsettledDeficit,
              activeBatchesCount: p.batches.length,
              nearestExpirationJalali: p.nearestExpirationJalali,
            };
          }),
        },
      };
    }

    case "get_low_stock_products": {
      if (
        !hasPermission(ctx.clinicUser, "tools.inventory_view") &&
        !hasPermission(ctx.clinicUser, "finance.inventory")
      ) {
        return { data: { error: "شما مجوز مشاهده موجودی انبار را ندارید." } };
      }

      const filter =
        args.filter === "OUT_OF_STOCK" || args.filter === "LOW_ONLY"
          ? args.filter
          : "ALL";

      const products = await fetchProductsWithBatches(ctx.clinicId);
      const flagged = products
        .filter((p) => p.totalStock <= p.alertThreshold)
        .sort((a, b) => a.totalStock - b.totalStock);

      const outOfStockCount = flagged.filter((p) => p.totalStock <= 0).length;
      const lowOnlyCount = flagged.filter((p) => p.totalStock > 0).length;

      const filtered =
        filter === "OUT_OF_STOCK"
          ? flagged.filter((p) => p.totalStock <= 0)
          : filter === "LOW_ONLY"
          ? flagged.filter((p) => p.totalStock > 0)
          : flagged;

      return {
        data: {
          filter,
          outOfStockCount,
          lowOnlyCount,
          totalFlaggedCount: flagged.length,
          products: filtered.slice(0, 30).map((p) => ({
            id: p.id,
            name: p.name,
            code: p.code,
            unit: p.unit,
            packageUnit: p.packageUnit,
            unitsPerPackage: p.unitsPerPackage,
            currentStock: p.totalStock,
            alertThreshold: p.alertThreshold,
            status: p.totalStock <= 0 ? "اتمام موجودی" : "نزدیک به اتمام",
            unsettledDeficit: p.unsettledDeficit,
          })),
        },
      };
    }

    case "get_inventory_sales_report": {
      if (
        !hasPermission(ctx.clinicUser, "finance.inventory") &&
        !hasPermission(ctx.clinicUser, "finance.accounting")
      ) {
        return {
          data: {
            error:
              "شما مجوز مشاهده گزارش فروش و هزینه کالاهای انبار (finance.inventory یا finance.accounting) را ندارید.",
          },
        };
      }

      const daysBack = Math.min(Math.max(Number(args.daysBack || 30), 1), 365);
      const fromParsed = args.fromJalali
        ? parseJalaliOrIsoDate(String(args.fromJalali), {
            allowFuture: true,
            minYear: 2016,
            maxYear: 2040,
          })
        : null;
      const toParsed = args.toJalali
        ? parseJalaliOrIsoDate(String(args.toJalali), {
            allowFuture: true,
            minYear: 2016,
            maxYear: 2040,
          })
        : null;

      let dateRange = getTehranDayRange(daysBack);
      if (fromParsed || toParsed) {
        const gte = fromParsed
          ? new Date(new Date(fromParsed.iso).getTime() - 12 * 3600 * 1000)
          : undefined;
        const lte = toParsed
          ? new Date(new Date(toParsed.iso).getTime() + 12 * 3600 * 1000 - 1)
          : undefined;
        dateRange = {
          gte: gte ?? new Date(0),
          lte: lte ?? new Date(),
        };
      }

      const productQuery = args.productQuery
        ? String(args.productQuery).trim()
        : "";
      const serviceQuery = args.serviceQuery
        ? String(args.serviceQuery).trim()
        : "";
      const staffQuery = args.staffQuery ? String(args.staffQuery).trim() : "";

      const [allProducts, allServices, allStaff] = await Promise.all([
        productQuery
          ? prisma.clinicProduct.findMany({
              where: { clinicId: ctx.clinicId },
              select: { id: true, name: true, code: true },
            })
          : Promise.resolve([]),
        serviceQuery
          ? prisma.service.findMany({
              where: { clinicId: ctx.clinicId },
              select: { id: true, title: true },
            })
          : Promise.resolve([]),
        staffQuery
          ? prisma.clinicUser.findMany({
              where: { clinicId: ctx.clinicId, deletedAt: null },
              select: { id: true, user: { select: { fullName: true } } },
            })
          : Promise.resolve([]),
      ]);

      let matchedProductIds: string[] | undefined;
      let matchedProductNames: string[] | undefined;
      if (productQuery) {
        const pMatches = findBestMatches(
          productQuery,
          allProducts,
          (p) => `${p.name} ${p.code || ""}`,
          0.5,
          5
        );
        if (pMatches.length === 0) {
          return {
            data: { error: `کالایی نزدیک به «${productQuery}» در انبار یافت نشد.` },
          };
        }
        const topOnly = pMatches[0].score >= 0.85 ? [pMatches[0]] : pMatches;
        matchedProductIds = topOnly.map((m) => m.item.id);
        matchedProductNames = topOnly.map((m) => m.item.name);
      }

      let matchedServiceId: string | undefined;
      let matchedServiceTitle: string | undefined;
      if (serviceQuery) {
        const sMatch = findBestMatches(
          serviceQuery,
          allServices,
          (s) => s.title,
          0.55,
          1
        )[0];
        if (!sMatch) {
          return {
            data: { error: `خدمتی نزدیک به «${serviceQuery}» یافت نشد.` },
          };
        }
        matchedServiceId = sMatch.item.id;
        matchedServiceTitle = sMatch.item.title;
      }

      let matchedStaffId: string | undefined;
      let matchedStaffName: string | undefined;
      if (staffQuery) {
        const stMatch = findBestMatches(
          staffQuery,
          allStaff,
          (s) => s.user.fullName || "",
          0.55,
          1
        )[0];
        if (!stMatch) {
          return {
            data: { error: `پرسنلی نزدیک به «${staffQuery}» یافت نشد.` },
          };
        }
        matchedStaffId = stMatch.item.id;
        matchedStaffName = stMatch.item.user.fullName || "پرسنل";
      }

      const [usages, stockOuts] = await Promise.all([
        prisma.usedConsumable.findMany({
          where: {
            clinicProduct: { clinicId: ctx.clinicId },
            ...(matchedProductIds
              ? { clinicProductId: { in: matchedProductIds } }
              : {}),
            providedService: {
              createdAt: dateRange,
              ...(matchedServiceId
                ? { subService: { serviceId: matchedServiceId } }
                : {}),
              ...(matchedStaffId ? { therapistId: matchedStaffId } : {}),
            },
          },
          include: {
            clinicProduct: { select: { name: true, unit: true } },
            providedService: {
              select: {
                createdAt: true,
                therapistNameSnapshot: true,
                client: {
                  select: {
                    fullName: true,
                    user: { select: { fullName: true } },
                  },
                },
                subService: {
                  select: { title: true, service: { select: { title: true } } },
                },
              },
            },
          },
          orderBy: { providedService: { createdAt: "desc" } },
        }),
        matchedServiceId
          ? Promise.resolve([])
          : prisma.inventoryStockOut.findMany({
              where: {
                clinicId: ctx.clinicId,
                createdAt: dateRange,
                ...(matchedProductIds
                  ? { clinicProductId: { in: matchedProductIds } }
                  : {}),
                ...(matchedStaffId ? { createdById: matchedStaffId } : {}),
              },
              include: {
                clinicProduct: { select: { name: true, unit: true } },
                createdBy: { select: { user: { select: { fullName: true } } } },
              },
              orderBy: { createdAt: "desc" },
            }),
      ]);

      const combined = [
        ...usages.map((u) => {
          const isSale = Boolean(u.sellingPrice && u.sellingPrice > 0);
          const totalCost = Math.round(u.unitCost * u.quantity);
          const totalRevenue = isSale
            ? Math.round((u.sellingPrice || 0) * u.quantity)
            : 0;
          return {
            source: "خدمت" as const,
            sourceLabel: `${u.providedService.subService.service.title} - ${u.providedService.subService.title}`,
            clientName:
              u.providedService.client?.fullName ||
              u.providedService.client?.user?.fullName ||
              null,
            productName: u.clinicProduct.name,
            unit: u.clinicProduct.unit,
            quantity: roundQty(u.quantity),
            isSale,
            totalCost,
            totalRevenue,
            netProfit: isSale ? totalRevenue - totalCost : 0,
            staffName: u.providedService.therapistNameSnapshot || "—",
            date: u.providedService.createdAt,
          };
        }),
        ...stockOuts.map((o) => {
          const isSale = Boolean(o.sellingPrice && o.sellingPrice > 0);
          const totalCost = Math.round(o.unitCost * o.quantity);
          const totalRevenue = isSale
            ? Math.round((o.sellingPrice || 0) * o.quantity)
            : 0;
          return {
            source: "خروج دستی" as const,
            sourceLabel: o.reason || "خروج دستی",
            clientName: null,
            productName: o.clinicProduct.name,
            unit: o.clinicProduct.unit,
            quantity: roundQty(o.quantity),
            isSale,
            totalCost,
            totalRevenue,
            netProfit: isSale ? totalRevenue - totalCost : 0,
            staffName: o.createdBy?.user.fullName || "—",
            date: o.createdAt,
          };
        }),
      ].sort((a, b) => b.date.getTime() - a.date.getTime());

      const totalConsumableExpenseToman = combined
        .filter((i) => !i.isSale)
        .reduce((sum, i) => sum + i.totalCost, 0);
      const totalSalesRevenueToman = combined
        .filter((i) => i.isSale)
        .reduce((sum, i) => sum + i.totalRevenue, 0);
      const totalSalesProfitToman = combined
        .filter((i) => i.isSale)
        .reduce((sum, i) => sum + i.netProfit, 0);

      return {
        data: {
          filters: {
            daysBack: fromParsed || toParsed ? undefined : daysBack,
            fromJalali: fromParsed?.jalali,
            toJalali: toParsed?.jalali,
            products: matchedProductNames,
            service: matchedServiceTitle,
            staff: matchedStaffName,
          },
          summary: {
            totalTransactionsCount: combined.length,
            serviceUsagesCount: usages.length,
            manualStockOutsCount: stockOuts.length,
            totalConsumableExpenseToman,
            totalSalesRevenueToman,
            totalSalesProfitToman,
          },
          recentRows: combined.slice(0, 15).map((r) => ({
            source: r.source,
            sourceLabel: r.sourceLabel,
            clientName: r.clientName,
            productName: r.productName,
            quantity: r.quantity,
            unit: r.unit,
            type: r.isSale ? "فروش کالا" : "هزینه مصرفی",
            totalCostToman: r.totalCost,
            totalRevenueToman: r.totalRevenue,
            netProfitToman: r.netProfit,
            staffName: r.staffName,
            dateJalali: formatDate(r.date, "yyyy/MM/dd", {
              calendarType: "shamsi",
            }),
          })),
        },
      };
    }

    case "get_inventory_service_usage": {
      if (
        !hasPermission(ctx.clinicUser, "finance.inventory") &&
        !hasPermission(ctx.clinicUser, "tools.inventory_view")
      ) {
        return {
          data: {
            error: "شما مجوز مشاهده مصرف کالا در خدمات را ندارید.",
          },
        };
      }

      const daysBack = Math.min(Math.max(Number(args.daysBack || 30), 1), 365);
      const range = getTehranDayRange(daysBack);
      const productQuery = args.productQuery
        ? String(args.productQuery).trim()
        : "";
      const serviceQuery = args.serviceQuery
        ? String(args.serviceQuery).trim()
        : "";
      const staffQuery = args.staffQuery ? String(args.staffQuery).trim() : "";
      const clientQuery = args.clientQuery
        ? String(args.clientQuery).trim()
        : "";

      const [allProducts, allServices, allStaff, clientMatches] =
        await Promise.all([
          productQuery
            ? prisma.clinicProduct.findMany({
                where: { clinicId: ctx.clinicId },
                select: { id: true, name: true, code: true },
              })
            : Promise.resolve([]),
          serviceQuery
            ? prisma.service.findMany({
                where: { clinicId: ctx.clinicId },
                select: { id: true, title: true },
              })
            : Promise.resolve([]),
          staffQuery
            ? prisma.clinicUser.findMany({
                where: { clinicId: ctx.clinicId, deletedAt: null },
                select: { id: true, user: { select: { fullName: true } } },
              })
            : Promise.resolve([]),
          clientQuery
            ? fuzzyFindClients(ctx.clinicId, clientQuery)
            : Promise.resolve([]),
        ]);

      let matchedProductIds: string[] | undefined;
      if (productQuery) {
        const pMatches = findBestMatches(
          productQuery,
          allProducts,
          (p) => `${p.name} ${p.code || ""}`,
          0.5,
          5
        );
        if (pMatches.length === 0) {
          return {
            data: { error: `کالایی نزدیک به «${productQuery}» یافت نشد.` },
          };
        }
        matchedProductIds = (
          pMatches[0].score >= 0.85 ? [pMatches[0]] : pMatches
        ).map((m) => m.item.id);
      }

      let matchedServiceId: string | undefined;
      if (serviceQuery) {
        const sMatch = findBestMatches(
          serviceQuery,
          allServices,
          (s) => s.title,
          0.55,
          1
        )[0];
        if (!sMatch) {
          return {
            data: { error: `خدمتی نزدیک به «${serviceQuery}» یافت نشد.` },
          };
        }
        matchedServiceId = sMatch.item.id;
      }

      let matchedStaffId: string | undefined;
      if (staffQuery) {
        const stMatch = findBestMatches(
          staffQuery,
          allStaff,
          (s) => s.user.fullName || "",
          0.55,
          1
        )[0];
        if (!stMatch) {
          return {
            data: { error: `درمانگری نزدیک به «${staffQuery}» یافت نشد.` },
          };
        }
        matchedStaffId = stMatch.item.id;
      }

      let matchedClientId: string | undefined;
      if (clientQuery) {
        if (clientMatches.length === 0) {
          return {
            data: { error: `مراجعی نزدیک به «${clientQuery}» یافت نشد.` },
          };
        }
        matchedClientId = clientMatches[0].item.id;
      }

      const usages = await prisma.usedConsumable.findMany({
        where: {
          clinicProduct: { clinicId: ctx.clinicId },
          ...(matchedProductIds
            ? { clinicProductId: { in: matchedProductIds } }
            : {}),
          providedService: {
            createdAt: range,
            ...(matchedServiceId
              ? { subService: { serviceId: matchedServiceId } }
              : {}),
            ...(matchedStaffId ? { therapistId: matchedStaffId } : {}),
            ...(matchedClientId ? { clientId: matchedClientId } : {}),
          },
        },
        include: {
          clinicProduct: { select: { id: true, name: true, unit: true } },
          providedService: {
            select: {
              createdAt: true,
              therapistNameSnapshot: true,
              subService: {
                select: { title: true, service: { select: { title: true } } },
              },
              client: {
                select: {
                  fullName: true,
                  user: { select: { fullName: true } },
                },
              },
            },
          },
        },
        orderBy: { providedService: { createdAt: "desc" } },
      });

      const totalsMap = new Map<
        string,
        { productName: string; unit: string; totalQuantity: number; count: number }
      >();
      for (const u of usages) {
        const current = totalsMap.get(u.clinicProduct.id);
        if (current) {
          current.totalQuantity = roundQty(current.totalQuantity + u.quantity);
          current.count += 1;
        } else {
          totalsMap.set(u.clinicProduct.id, {
            productName: u.clinicProduct.name,
            unit: u.clinicProduct.unit,
            totalQuantity: roundQty(u.quantity),
            count: 1,
          });
        }
      }

      return {
        data: {
          daysBack,
          totalUsagesCount: usages.length,
          totalsByProduct: Array.from(totalsMap.values()).sort(
            (a, b) => b.totalQuantity - a.totalQuantity
          ),
          recentUsages: usages.slice(0, 15).map((u) => ({
            dateJalali: formatDate(u.providedService.createdAt, "yyyy/MM/dd", {
              calendarType: "shamsi",
            }),
            productName: u.clinicProduct.name,
            quantity: roundQty(u.quantity),
            unit: u.clinicProduct.unit,
            service: `${u.providedService.subService.service.title} - ${u.providedService.subService.title}`,
            clientName:
              u.providedService.client.fullName ||
              u.providedService.client.user.fullName ||
              "نامشخص",
            therapist: u.providedService.therapistNameSnapshot || "—",
          })),
        },
      };
    }

    case "prepare_create_product": {
      if (!hasPermission(ctx.clinicUser, "finance.inventory")) {
        return {
          data: {
            error:
              "شما مجوز تعریف یا ویرایش کالای انبار (finance.inventory) را ندارید.",
          },
        };
      }

      const mode = args.mode === "UPDATE" ? "UPDATE" : "CREATE";
      const rawName = String(args.name || "").trim();
      const rawCode = args.code ? String(args.code).trim() : undefined;
      const rawUnit = args.unit ? String(args.unit).trim() : "";
      const rawPackageUnit = args.packageUnit
        ? String(args.packageUnit).trim()
        : "";
      const rawUnitsPerPkg =
        args.unitsPerPackage !== undefined
          ? Number(args.unitsPerPackage)
          : undefined;
      const rawThreshold =
        args.alertThreshold !== undefined
          ? Number(args.alertThreshold)
          : undefined;

      const existingProducts = await fetchProductsWithBatches(ctx.clinicId);

      if (mode === "UPDATE") {
        const lookup = String(args.existingProductQuery || rawName).trim();
        const match = findBestMatches(
          lookup,
          existingProducts,
          (p) => `${p.name} ${p.code || ""}`,
          0.55,
          1
        )[0]?.item;

        if (!match) {
          return {
            data: { error: `کالایی نزدیک به «${lookup}» برای ویرایش یافت نشد.` },
          };
        }

        const nextName = rawName || match.name;
        const nextUnit = rawUnit || match.unit;
        const nextPackageUnit =
          rawPackageUnit || match.packageUnit || undefined;
        const nextUnitsPerPackage = nextPackageUnit
          ? rawUnitsPerPkg && rawUnitsPerPkg > 1
            ? roundQty(rawUnitsPerPkg)
            : match.unitsPerPackage > 1
            ? match.unitsPerPackage
            : 1
          : 1;
        const nextThreshold =
          rawThreshold !== undefined && Number.isFinite(rawThreshold)
            ? Math.max(0, roundQty(rawThreshold))
            : match.alertThreshold;

        const draftAction: DraftAction = {
          type: "CREATE_PRODUCT",
          title: `تایید ویرایش کالا: ${match.name}`,
          summary: `مشخصات کالای «${nextName}» آماده به‌روزرسانی است.`,
          payload: {
            id: match.id,
            name: nextName,
            code: rawCode ?? (match.code || undefined),
            unit: nextUnit,
            packageUnit: nextPackageUnit,
            unitsPerPackage: nextUnitsPerPackage,
            alertThreshold: nextThreshold,
          },
        };

        return {
          data: { status: "DRAFT_READY", mode: "UPDATE", productName: nextName },
          draftAction,
        };
      }

      if (!rawName) {
        return { data: { error: "نام کالا برای ثبت در انبار الزامی است." } };
      }

      const targetKey = normalizeForHomonym(rawName);
      const duplicate = existingProducts.find(
        (p) => normalizeForHomonym(p.name) === targetKey
      );
      if (duplicate) {
        return {
          data: {
            status: "ALREADY_EXISTS",
            existingProduct: {
              id: duplicate.id,
              name: duplicate.name,
              unit: duplicate.unit,
              packageUnit: duplicate.packageUnit,
              unitsPerPackage: duplicate.unitsPerPackage,
              totalStock: duplicate.totalStock,
              alertThreshold: duplicate.alertThreshold,
            },
            instruction:
              "این کالا قبلاً در انبار تعریف شده است. از کاربر بپرسید آیا قصد شارژ موجودی (ورود به انبار) آن را دارد یا می‌خواهد مشخصات آن را ویرایش کند.",
          },
        };
      }

      const unit = rawUnit || "عدد";
      const packageUnit = rawPackageUnit || undefined;
      const unitsPerPackage =
        packageUnit && rawUnitsPerPkg && rawUnitsPerPkg > 1
          ? roundQty(rawUnitsPerPkg)
          : 1;
      const alertThreshold =
        rawThreshold !== undefined && Number.isFinite(rawThreshold)
          ? Math.max(0, roundQty(rawThreshold))
          : 5;

      const draftAction: DraftAction = {
        type: "CREATE_PRODUCT",
        title: "تایید تعریف کالای جدید در انبار",
        summary: `کالای «${rawName}» با واحد مصرف «${unit}»${
          packageUnit && unitsPerPackage > 1
            ? ` (هر ${packageUnit} = ${unitsPerPackage.toLocaleString("fa-IR")} ${unit})`
            : ""
        } آماده ثبت است.`,
        payload: {
          name: rawName,
          code: rawCode,
          unit,
          packageUnit,
          unitsPerPackage,
          alertThreshold,
        },
      };

      return {
        data: { status: "DRAFT_READY", mode: "CREATE", productName: rawName },
        draftAction,
      };
    }

    case "prepare_stock_in": {
      if (!hasPermission(ctx.clinicUser, "finance.inventory")) {
        return {
          data: {
            error:
              "شما مجوز ثبت ورود/شارژ کالا در انبار (finance.inventory) را ندارید.",
          },
        };
      }

      const productQuery = String(args.productQuery || "").trim();
      const rawQty = Number(args.quantity);
      if (!productQuery) {
        return { data: { error: "نام کالا برای ثبت ورود الزامی است." } };
      }
      if (!Number.isFinite(rawQty) || rawQty <= 0) {
        return { data: { error: "تعداد ورودی باید عددی بزرگ‌تر از صفر باشد." } };
      }

      const exclusiveSubQuery = args.exclusiveSubServiceQuery
        ? String(args.exclusiveSubServiceQuery).trim()
        : "";
      const exclusiveTherapistQuery = args.exclusiveTherapistQuery
        ? String(args.exclusiveTherapistQuery).trim()
        : "";

      const [products, subServices, therapists] = await Promise.all([
        fetchProductsWithBatches(ctx.clinicId),
        exclusiveSubQuery
          ? prisma.subService.findMany({
              where: { service: { clinicId: ctx.clinicId } },
              select: {
                id: true,
                title: true,
                service: { select: { title: true } },
              },
            })
          : Promise.resolve([]),
        exclusiveTherapistQuery
          ? prisma.clinicUser.findMany({
              where: {
                clinicId: ctx.clinicId,
                isActive: true,
                deletedAt: null,
                canBeTherapist: true,
              },
              select: { id: true, user: { select: { fullName: true } } },
            })
          : Promise.resolve([]),
      ]);

      const matchedProduct = findBestMatches(
        productQuery,
        products,
        (p) => `${p.name} ${p.code || ""}`,
        0.48,
        1
      )[0]?.item;

      if (!matchedProduct) {
        return {
          data: {
            error: `کالایی نزدیک به «${productQuery}» در انبار یافت نشد. ابتدا با prepare_create_product آن را تعریف کنید.`,
          },
        };
      }

      const hasPkg = Boolean(
        matchedProduct.packageUnit && matchedProduct.unitsPerPackage > 1
      );
      const entryMode: "UNIT" | "PACKAGE" = hasPkg
        ? args.entryMode === "UNIT"
          ? "UNIT"
          : "PACKAGE"
        : "UNIT";

      const purchasePriceMissing =
        args.purchasePrice === undefined || args.purchasePrice === null;
      const purchasePrice = purchasePriceMissing
        ? 0
        : Math.max(0, Math.round(Number(args.purchasePrice) || 0));

      const rawSellingPrice =
        args.sellingPrice !== undefined && args.sellingPrice !== null
          ? Math.round(Number(args.sellingPrice) || 0)
          : 0;
      const sellingPrice = rawSellingPrice > 0 ? rawSellingPrice : undefined;

      let expirationDateIso: string | undefined;
      let expirationDateJalali: string | undefined;
      let expirationDateWarning: string | undefined;
      if (args.expirationDateJalali) {
        const rawExp = String(args.expirationDateJalali).trim();
        const parsed = parseJalaliOrIsoDate(rawExp, {
          allowFuture: true,
          minYear: 2020,
          maxYear: 2045,
        });
        if (parsed) {
          expirationDateIso = parsed.iso;
          expirationDateJalali = parsed.jalali;
        } else {
          expirationDateWarning = `تاریخ انقضای دریافت‌شده («${rawExp}») معتبر نبود؛ لطفاً از تقویم زیر اصلاح کنید.`;
        }
      }

      let exclusiveSubServiceId: string | undefined;
      let exclusiveSubServiceLabel: string | undefined;
      if (exclusiveSubQuery && subServices.length > 0) {
        const sMatch = findBestMatches(
          exclusiveSubQuery,
          subServices,
          (s) => `${s.service.title} ${s.title}`,
          0.5,
          1
        )[0]?.item;
        if (sMatch) {
          exclusiveSubServiceId = sMatch.id;
          exclusiveSubServiceLabel = `${sMatch.service.title} - ${sMatch.title}`;
        }
      }

      let exclusiveTherapistId: string | undefined;
      let exclusiveTherapistName: string | undefined;
      if (exclusiveTherapistQuery && therapists.length > 0) {
        const tMatch = findBestMatches(
          exclusiveTherapistQuery,
          therapists,
          (t) => t.user.fullName || "",
          0.55,
          1
        )[0]?.item;
        if (tMatch) {
          exclusiveTherapistId = tMatch.id;
          exclusiveTherapistName = tMatch.user.fullName || "درمانگر";
        }
      }

      const modeLabel =
        entryMode === "PACKAGE" && matchedProduct.packageUnit
          ? matchedProduct.packageUnit
          : matchedProduct.unit;
      const finalUnits =
        entryMode === "PACKAGE"
          ? roundQty(rawQty * matchedProduct.unitsPerPackage)
          : roundQty(rawQty);

      const draftAction: DraftAction = {
        type: "STOCK_IN",
        title: "تایید ورود / شارژ کالا به انبار",
        summary: `ورود ${roundQty(rawQty).toLocaleString("fa-IR")} ${modeLabel} «${matchedProduct.name}»${
          entryMode === "PACKAGE"
            ? ` (معادل ${finalUnits.toLocaleString("fa-IR")} ${matchedProduct.unit})`
            : ""
        } آماده ثبت است.`,
        payload: {
          clinicProductId: matchedProduct.id,
          productName: matchedProduct.name,
          unit: matchedProduct.unit,
          packageUnit: matchedProduct.packageUnit || undefined,
          unitsPerPackage: matchedProduct.unitsPerPackage,
          unsettledDeficit: matchedProduct.unsettledDeficit,
          entryMode,
          quantity: roundQty(rawQty),
          purchasePrice,
          purchasePriceMissing,
          sellingPrice,
          expirationDate: expirationDateIso,
          expirationDateJalali,
          expirationDateWarning,
          exclusiveSubServiceId,
          exclusiveSubServiceLabel,
          exclusiveTherapistId,
          exclusiveTherapistName,
        },
      };

      return {
        data: {
          status: "DRAFT_READY",
          productName: matchedProduct.name,
          entryMode,
          quantity: roundQty(rawQty),
          finalConsumptionUnits: finalUnits,
          unit: matchedProduct.unit,
          unsettledDeficit: matchedProduct.unsettledDeficit,
          purchasePriceMissing,
          ...(expirationDateWarning ? { expirationDateWarning } : {}),
        },
        draftAction,
      };
    }

    case "prepare_stock_out": {
      if (!hasPermission(ctx.clinicUser, "finance.inventory")) {
        return {
          data: {
            error:
              "شما مجوز ثبت خروج/کسر کالا از انبار (finance.inventory) را ندارید.",
          },
        };
      }

      const productQuery = String(args.productQuery || "").trim();
      const rawQty = Number(args.quantity);
      if (!productQuery) {
        return { data: { error: "نام کالا برای کسر از موجودی الزامی است." } };
      }
      if (!Number.isFinite(rawQty) || rawQty <= 0) {
        return { data: { error: "مقدار خروجی باید عددی بزرگ‌تر از صفر باشد." } };
      }

      const products = await fetchProductsWithBatches(ctx.clinicId);
      const matchedProduct = findBestMatches(
        productQuery,
        products,
        (p) => `${p.name} ${p.code || ""}`,
        0.48,
        1
      )[0]?.item;

      if (!matchedProduct) {
        return {
          data: {
            error: `کالایی نزدیک به «${productQuery}» در انبار یافت نشد.`,
          },
        };
      }

      const hasPkg = Boolean(
        matchedProduct.packageUnit && matchedProduct.unitsPerPackage > 1
      );
      const usePackage = args.entryMode === "PACKAGE" && hasPkg;
      const finalUnitQty = usePackage
        ? roundQty(rawQty * matchedProduct.unitsPerPackage)
        : roundQty(rawQty);

      const conversionNote = usePackage
        ? `${roundQty(rawQty).toLocaleString("fa-IR")} ${matchedProduct.packageUnit} × ${matchedProduct.unitsPerPackage.toLocaleString("fa-IR")} = ${finalUnitQty.toLocaleString("fa-IR")} ${matchedProduct.unit}`
        : undefined;

      const rawSellingPrice =
        args.sellingPrice !== undefined && args.sellingPrice !== null
          ? Math.round(Number(args.sellingPrice) || 0)
          : 0;
      const unitSellingPrice =
        rawSellingPrice > 0
          ? usePackage
            ? Math.round(rawSellingPrice / matchedProduct.unitsPerPackage)
            : rawSellingPrice
          : undefined;

      let rem = finalUnitQty;
      let estCost = 0;
      for (const b of matchedProduct.batches) {
        if (rem <= 0) break;
        const take = Math.min(b.quantity, rem);
        estCost += take * b.purchasePrice;
        rem -= take;
      }
      const estimatedUnitCost =
        finalUnitQty > 0 && rem === 0 ? Math.round(estCost / finalUnitQty) : 0;

      const reason = String(args.reason || "").trim() || "خروج دستی از انبار";

      const draftAction: DraftAction = {
        type: "STOCK_OUT",
        title: "تایید خروج / کسر کالا از انبار",
        summary: `کسر ${finalUnitQty.toLocaleString("fa-IR")} ${matchedProduct.unit} از «${matchedProduct.name}» (موجودی فعلی: ${matchedProduct.totalStock.toLocaleString("fa-IR")} ${matchedProduct.unit})`,
        payload: {
          clinicProductId: matchedProduct.id,
          productName: matchedProduct.name,
          unit: matchedProduct.unit,
          availableStock: matchedProduct.totalStock,
          quantity: finalUnitQty,
          conversionNote,
          estimatedUnitCost,
          sellingPrice: unitSellingPrice,
          reason,
        },
      };

      return {
        data: {
          status: "DRAFT_READY",
          productName: matchedProduct.name,
          requestedQuantity: finalUnitQty,
          availableStock: matchedProduct.totalStock,
          insufficientStock: finalUnitQty > matchedProduct.totalStock,
          unit: matchedProduct.unit,
          estimatedUnitCostToman: estimatedUnitCost,
        },
        draftAction,
      };
    }

    case "get_today_appointments": {
      if (!hasPermission(ctx.clinicUser, "appointments.view")) {
        return {
          data: {
            error: "شما مجوز مشاهده نوبت‌ها (appointments.view) را ندارید.",
          },
        };
      }
      const dayOffset = Math.min(Math.max(Number(args.dayOffset || 0), 0), 7);
      const start = new Date();
      start.setDate(start.getDate() + dayOffset);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);

      const appointments = await prisma.appointment.findMany({
        where: {
          clinicId: ctx.clinicId,
          date: { gte: start, lte: end },
          status: { notIn: ["CANCELED"] },
        },
        orderBy: { startTime: "asc" },
        take: 15,
        select: {
          startTime: true,
          status: true,
          client: {
            select: { fullName: true, user: { select: { fullName: true } } },
          },
          service: { select: { title: true } },
          subService: { select: { title: true } },
          therapist: { select: { user: { select: { fullName: true } } } },
        },
      });

      return {
        data: {
          dayOffset,
          count: appointments.length,
          appointments: appointments.map((a) => ({
            time: a.startTime,
            status: a.status,
            clientName: a.client.fullName || a.client.user.fullName || "نامشخص",
            service: a.subService?.title || a.service.title,
            therapist: a.therapist?.user.fullName || "تعیین‌نشده",
          })),
        },
      };
    }

    case "prepare_create_client": {
      if (!hasPermission(ctx.clinicUser, "patients.create")) {
        return {
          data: {
            error: "شما مجوز ثبت پرونده جدید (patients.create) را ندارید.",
          },
        };
      }

      const fullName = String(args.fullName || "").trim();
      const nickname = args.nickname ? String(args.nickname).trim() : "";
      const gender: "FEMALE" | "MALE" =
        args.gender === "MALE" ? "MALE" : "FEMALE";
      const noPhone = Boolean(args.noPhone);
      const rawPhone = normalizePersianDigits(String(args.phone || "")).trim();
      const rawNationalId = normalizePersianDigits(
        String(args.nationalId || "")
      )
        .replace(/\D/g, "")
        .trim();
      const noNationalId = Boolean(args.noNationalId) || !rawNationalId;
      const rawBirthDate = args.birthDateJalali
        ? String(args.birthDateJalali).trim()
        : "";
      const referrerQuery = args.referrerQuery
        ? String(args.referrerQuery).trim()
        : "";
      const notes = args.notes ? String(args.notes).trim() : undefined;

      if (!fullName) {
        return { data: { error: "نام و نام خانوادگی مراجع الزامی است." } };
      }

      let cleanPhone = "";
      if (!noPhone && rawPhone) {
        if (!isValidIranPhone(rawPhone)) {
          return {
            data: {
              error:
                "شماره موبایل معتبر نیست. لطفاً شماره موبایل ۱۱ رقمی (مثلاً ۰۹۱۲...) را بفرمایید یا اعلام کنید که فاقد شماره است.",
            },
          };
        }
        cleanPhone = normalizeIranPhone(rawPhone);
        const dupPhone = await prisma.client.findFirst({
          where: { clinicId: ctx.clinicId, user: { phone: cleanPhone } },
          select: {
            fullName: true,
            fileNumber: true,
            user: { select: { fullName: true } },
          },
        });
        if (dupPhone) {
          const dupName =
            dupPhone.fullName || dupPhone.user.fullName || "بدون نام";
          return {
            data: {
              error: `این شماره موبایل قبلاً در پرونده «${dupName}»${
                dupPhone.fileNumber ? ` (شماره پرونده ${dupPhone.fileNumber})` : ""
              } ثبت شده است.`,
            },
          };
        }
      }

      if (!noNationalId && rawNationalId) {
        if (!isValidIranNationalId(rawNationalId)) {
          return {
            data: {
              error: `کد ملی «${rawNationalId}» معتبر نیست. لطفاً کد ملی ۱۰ رقمی صحیح را وارد کنید.`,
            },
          };
        }
        const dupNat = await prisma.client.findFirst({
          where: { clinicId: ctx.clinicId, user: { nationalId: rawNationalId } },
          select: {
            fullName: true,
            fileNumber: true,
            user: { select: { fullName: true } },
          },
        });
        if (dupNat) {
          const dupName = dupNat.fullName || dupNat.user.fullName || "بدون نام";
          return {
            data: {
              error: `این کد ملی قبلاً در پرونده «${dupName}»${
                dupNat.fileNumber ? ` (شماره پرونده ${dupNat.fileNumber})` : ""
              } ثبت شده است.`,
            },
          };
        }
      }

      if (!nickname) {
        const homonyms = await findHomonymClients(ctx.clinicId, fullName);
        if (homonyms.length > 0) {
          return {
            data: {
              status: "NEEDS_NICKNAME",
              needsNickname: true,
              homonymClients: homonyms.map((c) => ({
                fullName: c.fullName || c.user.fullName || "بدون نام",
                nickname: c.nickname,
                fileNumber: c.fileNumber,
              })),
              instruction:
                "مراجع هم‌نام در کلینیک وجود دارد. هیچ سوال دیگری درباره شماره موبایل، کد ملی، تاریخ تولد، جنسیت، معرف یا توضیحات نپرس و هیچ اسم مستعاری از خودت حدس نزن. فقط در یک جمله کوتاه اسم مستعار مراجع جدید را بپرس.",
            },
          };
        }
      }

      if (!noPhone && !cleanPhone) {
        return {
          data: {
            status: "NEEDS_PHONE",
            needsPhone: true,
            error:
              "لطفاً شماره موبایل ۱۱ رقمی مراجع را بفرمایید (یا اعلام کنید فاقد شماره موبایل است).",
          },
        };
      }

      let birthDateIso: string | undefined;
      let birthDateJalali: string | undefined;
      let birthDateWarning: string | undefined;
      if (rawBirthDate) {
        const parsed = parseJalaliOrIsoDate(rawBirthDate, {
          allowFuture: false,
          minYear: 1940,
          maxYear: 2100,
        });
        if (parsed) {
          birthDateIso = parsed.iso;
          birthDateJalali = parsed.jalali;
        } else {
          birthDateWarning = `تاریخ تولد دریافت‌شده («${rawBirthDate}») معتبر نبود؛ لطفاً از تقویم زیر اصلاح کنید.`;
        }
      }

      let referrerType: "CLIENT" | "STAFF" | "NONE" = "NONE";
      let referrerId: string | undefined;
      let referrerLabel: string | undefined;
      let referralSource: string | undefined;

      if (referrerQuery) {
        const [staffList, clientMatches] = await Promise.all([
          prisma.clinicUser.findMany({
            where: {
              clinicId: ctx.clinicId,
              isActive: true,
              deletedAt: null,
              canBeReferrer: true,
            },
            select: { id: true, user: { select: { fullName: true } } },
          }),
          fuzzyFindClients(ctx.clinicId, referrerQuery),
        ]);

        const staffMatch = findBestMatches(
          referrerQuery,
          staffList,
          (s) => s.user.fullName || "",
          0.7,
          1
        )[0];
        const clientMatch = clientMatches.find((c) => c.score >= 0.72);

        if (staffMatch && (!clientMatch || staffMatch.score >= clientMatch.score)) {
          referrerType = "STAFF";
          referrerId = staffMatch.item.id;
          referrerLabel = `پرسنل: ${staffMatch.item.user.fullName || "نامشخص"}`;
        } else if (clientMatch) {
          referrerType = "CLIENT";
          referrerId = clientMatch.item.id;
          referrerLabel = `مراجع: ${
            clientMatch.item.fullName || clientMatch.item.user.fullName || "نامشخص"
          }`;
        } else {
          referralSource = referrerQuery;
          referrerLabel = `نحوه آشنایی: ${referrerQuery}`;
        }
      }

      const draftAction: DraftAction = {
        type: "CREATE_CLIENT",
        title: "تایید ثبت پرونده مراجع جدید",
        summary: `پرونده برای «${fullName}»${
          nickname ? ` (${nickname})` : ""
        } آماده ثبت نهایی است.`,
        payload: {
          fullName,
          nickname: nickname || undefined,
          gender,
          phone: cleanPhone,
          noPhone,
          nationalId: noNationalId ? undefined : rawNationalId,
          noNationalId,
          birthDate: birthDateIso,
          birthDateJalali,
          birthDateWarning,
          referralSource,
          referrerType,
          referrerId,
          referrerLabel,
          notes,
        },
      };

      return {
        data: {
          status: "DRAFT_READY",
          message: birthDateWarning
            ? `پیش‌نویس آماده است. ${birthDateWarning}`
            : "پیش‌نویس ثبت پرونده با تمام اعتبارسنجی‌ها آماده تایید است.",
          ...(birthDateWarning ? { birthDateWarning } : {}),
        },
        draftAction,
      };
    }

    case "prepare_create_service": {
      if (!hasPermission(ctx.clinicUser, "services.create")) {
        return {
          data: {
            error: "شما مجوز ثبت خدمت و فاکتور (services.create) را ندارید.",
          },
        };
      }

      type RawExtraConsumable = {
        productQuery?: string;
        quantity?: number;
        entryMode?: "UNIT" | "PACKAGE";
        sellingPrice?: number;
      };
      type RawServiceItem = {
        serviceQuery?: string;
        customPrice?: number;
        therapistQuery?: string;
        extraConsumables?: RawExtraConsumable[];
      };

      const clientQuery = String(args.clientQuery || "").trim();
      const globalTherapistQuery = args.therapistQuery
        ? String(args.therapistQuery).trim()
        : "";
      const discountAmount = Math.max(
        0,
        Math.round(Number(args.discountAmount) || 0)
      );
      const discountReason = args.discountReason
        ? String(args.discountReason).trim()
        : undefined;
      const extraChargeAmount = Math.max(
        0,
        Math.round(Number(args.extraChargeAmount) || 0)
      );
      const extraChargeReason = args.extraChargeReason
        ? String(args.extraChargeReason).trim()
        : undefined;
      let depositAmount = Math.max(
        0,
        Math.round(Number(args.depositAmount) || 0)
      );
      const applyTax = Boolean(args.applyTax);
      const description = args.description
        ? String(args.description).trim()
        : undefined;

      // یکسان‌سازی ورودی تک‌خدمتی و چندخدمتی
      const rawServicesInput: RawServiceItem[] =
        Array.isArray(args.services) && args.services.length > 0
          ? (args.services as RawServiceItem[])
          : args.serviceQuery
          ? [
              {
                serviceQuery: String(args.serviceQuery).trim(),
                customPrice:
                  typeof args.customPrice === "number"
                    ? args.customPrice
                    : undefined,
                therapistQuery: globalTherapistQuery || undefined,
              },
            ]
          : [];

      if (rawServicesInput.length === 0) {
        return {
          data: {
            error: "لطفاً حداقل یک خدمت یا زیرسرویس برای ثبت مشخص کنید.",
          },
        };
      }

      const globalExtraConsumables: RawExtraConsumable[] = Array.isArray(
        args.extraConsumables
      )
        ? (args.extraConsumables as RawExtraConsumable[])
        : [];

      const rawPayments = Array.isArray(args.payments)
        ? (args.payments as Array<{
            method?: PaymentMethodType;
            amount?: number;
            isRemainder?: boolean;
            providerOrTerminalQuery?: string;
          }>)
        : [];

      const needsTherapistLookup =
        Boolean(globalTherapistQuery) ||
        rawServicesInput.some((s) => Boolean(s.therapistQuery?.trim()));

      const serviceScopeFilter = buildServiceScopeFilter(ctx.clinicUser);

      const [
        clinic,
        clientMatches,
        allSubServices,
        allProducts,
        therapists,
        terminals,
        creditProviders,
      ] = await Promise.all([
        prisma.clinic.findUnique({
          where: { id: ctx.clinicId },
          select: { vatPercent: true },
        }),
        fuzzyFindClients(ctx.clinicId, clientQuery),
        prisma.subService.findMany({
          where: {
            service: {
              clinicId: ctx.clinicId,
              ...serviceScopeFilter,
            },
          },
          select: {
            id: true,
            serviceId: true,
            title: true,
            price: true,
            attributes: true,
            defaultProducts: {
              select: {
                clinicProductId: true,
                quantity: true,
                clinicProduct: { select: { id: true, name: true, unit: true } },
              },
            },
            service: {
              select: {
                id: true,
                title: true,
                taxEnabled: true,
                defaultServiceProducts: {
                  select: {
                    clinicProductId: true,
                    quantity: true,
                    clinicProduct: {
                      select: { id: true, name: true, unit: true },
                    },
                  },
                },
              },
            },
          },
        }),
        fetchProductsWithBatches(ctx.clinicId),
        needsTherapistLookup
          ? prisma.clinicUser.findMany({
              where: {
                clinicId: ctx.clinicId,
                isActive: true,
                deletedAt: null,
                canBeTherapist: true,
              },
              select: { id: true, user: { select: { fullName: true } } },
            })
          : Promise.resolve([]),
        prisma.paymentTerminal.findMany({
          where: { clinicId: ctx.clinicId, isActive: true },
          select: {
            id: true,
            name: true,
            bankAccount: { select: { bankName: true } },
          },
        }),
        prisma.clinicCreditProvider.findMany({
          where: { clinicId: ctx.clinicId, isActive: true },
          select: {
            id: true,
            title: true,
            commissionPercent: true,
            clientFeePercent: true,
          },
        }),
      ]);

      const bestClient = clientMatches[0]?.item;
      if (!bestClient) {
        return {
          data: {
            error: `مراجعی نزدیک به «${clientQuery}» در کلینیک پیدا نشد.`,
          },
        };
      }

      const productById = new Map(allProducts.map((p) => [p.id, p]));

      const resolveTherapist = (query?: string) => {
        const q = (query || "").trim();
        if (!q || therapists.length === 0) return undefined;
        const tMatch = findBestMatches(
          q,
          therapists,
          (t) => t.user.fullName || "",
          0.55,
          1
        )[0];
        return tMatch
          ? {
              id: tMatch.item.id,
              name: tMatch.item.user.fullName || "پرسنل",
            }
          : undefined;
      };

      const defaultTherapist = resolveTherapist(globalTherapistQuery);

      const resolveExtraConsumable = (
        raw: RawExtraConsumable
      ): DraftServiceConsumable | { error: string } => {
        const pq = String(raw.productQuery || "").trim();
        if (!pq) return { error: "نام کالای مصرفی اضافی مشخص نیست." };
        const matched = findBestMatches(
          pq,
          allProducts,
          (p) => `${p.name} ${p.code || ""}`,
          0.48,
          1
        )[0]?.item;
        if (!matched) {
          return {
            error: `کالای مصرفی نزدیک به «${pq}» در انبار کلینیک یافت نشد.`,
          };
        }

        const rawQty = Number(raw.quantity);
        const baseQty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
        const hasPkg = Boolean(matched.packageUnit && matched.unitsPerPackage > 1);
        const usePkg = raw.entryMode === "PACKAGE" && hasPkg;
        const finalQty = usePkg
          ? roundQty(baseQty * matched.unitsPerPackage)
          : roundQty(baseQty);

        const defaultSellingPrice = matched.batches[0]?.sellingPrice ?? 0;
        const sellingPrice =
          typeof raw.sellingPrice === "number" && raw.sellingPrice >= 0
            ? Math.round(raw.sellingPrice)
            : defaultSellingPrice;

        return {
          uid: crypto.randomUUID(),
          clinicProductId: matched.id,
          productName: matched.name,
          unit: matched.unit,
          quantity: finalQty,
          sellingPrice,
          availableStock: matched.totalStock,
          isDefault: false,
          sourceLabel: "اضافی",
        };
      };

      // منطق مشابه ویزارد سایت: مصرفی دیفالت سطح دسته‌بندی خدمت فقط یک‌بار به ازای هر Service اضافه می‌شود
      const appliedServiceCategoryIds = new Set<string>();
      const resolvedServices: DraftServiceLineItem[] = [];

      for (const rawSrv of rawServicesInput) {
        const sq = String(rawSrv.serviceQuery || "").trim();
        if (!sq) continue;

        const subMatch = findBestMatches(
          sq,
          allSubServices,
          (s) => `${s.service.title} ${s.title}`,
          0.5,
          3
        )[0]?.item;

        if (!subMatch) {
          return {
            data: {
              error: `خدمتی نزدیک به «${sq}» در کاتالوگ کلینیک یافت نشد.`,
            },
          };
        }

        const lineTherapist =
          resolveTherapist(rawSrv.therapistQuery) ?? defaultTherapist;

        const linePrice =
          typeof rawSrv.customPrice === "number" && rawSrv.customPrice > 0
            ? Math.round(rawSrv.customPrice)
            : subMatch.price;

        // ۱. ساخت مصرفی‌های دیفالت (سطح خدمت اصلی فقط یک‌بار + سطح زیرسرویس)
        const defaultMap = new Map<string, DraftServiceConsumable>();

        if (!appliedServiceCategoryIds.has(subMatch.serviceId)) {
          appliedServiceCategoryIds.add(subMatch.serviceId);
          for (const sdp of subMatch.service.defaultServiceProducts) {
            const prod = productById.get(sdp.clinicProductId);
            const sp = prod?.batches[0]?.sellingPrice ?? 0;
            const prev = defaultMap.get(sdp.clinicProductId);
            if (prev) {
              prev.quantity = roundQty(prev.quantity + sdp.quantity);
            } else {
              defaultMap.set(sdp.clinicProductId, {
                uid: crypto.randomUUID(),
                clinicProductId: sdp.clinicProductId,
                productName: sdp.clinicProduct.name,
                unit: sdp.clinicProduct.unit,
                quantity: roundQty(sdp.quantity),
                sellingPrice: sp,
                availableStock: prod?.totalStock ?? 0,
                isDefault: true,
                sourceLabel: "دیفالت خدمت",
              });
            }
          }
        }

        for (const dp of subMatch.defaultProducts) {
          const prod = productById.get(dp.clinicProductId);
          const sp = prod?.batches[0]?.sellingPrice ?? 0;
          const prev = defaultMap.get(dp.clinicProductId);
          if (prev) {
            prev.quantity = roundQty(prev.quantity + dp.quantity);
          } else {
            defaultMap.set(dp.clinicProductId, {
              uid: crypto.randomUUID(),
              clinicProductId: dp.clinicProductId,
              productName: dp.clinicProduct.name,
              unit: dp.clinicProduct.unit,
              quantity: roundQty(dp.quantity),
              sellingPrice: sp,
              availableStock: prod?.totalStock ?? 0,
              isDefault: true,
              sourceLabel: "دیفالت زیرسرویس",
            });
          }
        }

        const lineConsumables: DraftServiceConsumable[] = Array.from(
          defaultMap.values()
        );

        // ۲. مصرفی‌های اضافی اختصاصی این خدمت
        for (const extra of rawSrv.extraConsumables ?? []) {
          const resolvedExtra = resolveExtraConsumable(extra);
          if ("error" in resolvedExtra) {
            return { data: { error: resolvedExtra.error } };
          }
          lineConsumables.push(resolvedExtra);
        }

        resolvedServices.push({
          uid: crypto.randomUUID(),
          serviceId: subMatch.serviceId,
          serviceTitle: subMatch.service.title,
          subServiceId: subMatch.id,
          subServiceTitle: subMatch.title,
          taxEnabled: Boolean(subMatch.service.taxEnabled),
          finalPrice: linePrice,
          therapistId: lineTherapist?.id,
          therapistName: lineTherapist?.name,
          attributes: parseAttributes(subMatch.attributes),
          consumables: lineConsumables,
        });
      }

      if (resolvedServices.length === 0) {
        return {
          data: { error: "هیچ خدمت معتبری برای ثبت در فاکتور یافت نشد." },
        };
      }

      // ۳. مصرفی‌های اضافی کلی فاکتور روی اولین ردیف خدمت قرار می‌گیرند (مثل ساختار ویزارد)
      for (const extra of globalExtraConsumables) {
        const resolvedExtra = resolveExtraConsumable(extra);
        if ("error" in resolvedExtra) {
          return { data: { error: resolvedExtra.error } };
        }
        resolvedServices[0].consumables.push(resolvedExtra);
      }

      const calcServiceLines = resolvedServices.map((s) => ({
        finalPrice: s.finalPrice,
        taxEnabled: s.taxEnabled,
        consumables: s.consumables.map((c) => ({
          quantity: c.quantity,
          sellingPrice: c.sellingPrice,
        })),
      }));

      const preCalc = calculateInvoiceFinancials({
        services: calcServiceLines,
        discountAmount,
        extraChargeAmount,
        depositAmount,
        depositServiceSelected: depositAmount > 0,
        vatPercent: clinic?.vatPercent ?? 0,
        applyTax,
        payments: [],
        remainingMode: "DEBT",
        installments: [],
        creditProviders,
        clientWalletBalance: bestClient.walletBalance,
        hasActiveTerminals: terminals.length > 0,
      });

      const fixedSum = rawPayments.reduce((sum, p) => {
        if (p.isRemainder) return sum;
        const amt = Number(p.amount) || 0;
        return sum + (amt > 0 ? Math.round(amt) : 0);
      }, 0);

      if (
        !rawPayments.some((p) => p.isRemainder) &&
        fixedSum > preCalc.baseTotalBeforeCreditFee &&
        depositAmount === 0
      ) {
        depositAmount = fixedSum - preCalc.baseTotalBeforeCreditFee;
      }

      const baseTotal =
        preCalc.baseTotalBeforeCreditFee +
        (depositAmount > 0 && preCalc.depositAmount === 0 ? depositAmount : 0);
      let remainingPrincipal = Math.max(0, baseTotal - fixedSum);
      const resolvedPayments: DraftPaymentItem[] = [];

      for (const p of rawPayments) {
        const method: PaymentMethodType =
          p.method &&
          ["CASH", "POS", "CARD_TO_CARD", "WALLET", "CREDIT"].includes(p.method)
            ? p.method
            : "CASH";

        const amount = p.isRemainder
          ? remainingPrincipal
          : Math.round(Number(p.amount) || 0);
        if (p.isRemainder) remainingPrincipal = 0;
        if (amount <= 0) continue;

        const item: DraftPaymentItem = {
          paymentMethod: method,
          amount,
        };

        if (method === "POS" && terminals.length > 0) {
          const q = (p.providerOrTerminalQuery || "").trim();
          const matchedTerminal = q
            ? findBestMatches(
                q,
                terminals,
                (t) => `${t.name} ${t.bankAccount.bankName}`,
                0.45,
                1
              )[0]?.item
            : terminals[0];
          if (matchedTerminal) {
            item.terminalId = matchedTerminal.id;
            item.terminalName = `${matchedTerminal.name} (${matchedTerminal.bankAccount.bankName})`;
          }
        }

        if (method === "CREDIT" && creditProviders.length > 0) {
          const q = (p.providerOrTerminalQuery || "").trim();
          const matchedProvider = q
            ? findBestMatches(q, creditProviders, (c) => c.title, 0.45, 1)[0]
                ?.item
            : creditProviders[0];
          if (matchedProvider) {
            item.creditProviderId = matchedProvider.id;
            item.creditProviderTitle = matchedProvider.title;
          }
        }

        resolvedPayments.push(item);
      }

      const finalCalc = calculateInvoiceFinancials({
        services: calcServiceLines,
        discountAmount,
        extraChargeAmount,
        depositAmount,
        depositServiceSelected: depositAmount > 0,
        vatPercent: clinic?.vatPercent ?? 0,
        applyTax,
        payments: resolvedPayments.map((p) => ({
          paymentMethod: p.paymentMethod,
          amount: p.amount,
          terminalId: p.terminalId ?? null,
          creditProviderId: p.creditProviderId ?? null,
        })),
        remainingMode: "DEBT",
        installments: [],
        creditProviders,
        clientWalletBalance: bestClient.walletBalance,
        hasActiveTerminals: terminals.length > 0,
      });

      const enrichedPayments: DraftPaymentItem[] = resolvedPayments.map(
        (p, idx) => {
          const cb = finalCalc.creditBreakdown[idx];
          return cb
            ? {
                ...p,
                creditClientFee: cb.clientFee,
                creditTotalCharge: cb.totalCharge,
              }
            : p;
        }
      );

      const clientName =
        bestClient.fullName || bestClient.user.fullName || "بدون نام";
      const servicesDisplayTitle = resolvedServices
        .map((s) => `${s.serviceTitle} - ${s.subServiceTitle}`)
        .join(" + ");

      const totalConsumablesCount = resolvedServices.reduce(
        (sum, s) => sum + s.consumables.length,
        0
      );

      const draftAction: DraftAction = {
        type: "CREATE_SERVICE",
        title:
          resolvedServices.length > 1
            ? `تایید ثبت ${resolvedServices.length.toLocaleString("fa-IR")} خدمت و فاکتور`
            : "تایید ثبت خدمت و فاکتور",
        summary: `«${servicesDisplayTitle}» برای «${clientName}» — جمع کل: ${finalCalc.finalTotal.toLocaleString("fa-IR")} تومان`,
        payload: {
          clientId: bestClient.id,
          clientName,
          services: resolvedServices,
          servicesSum: finalCalc.servicesSum,
          consumablesSellSum: finalCalc.consumablesSellSum,
          subTotal: finalCalc.subTotal,
          discountAmount: finalCalc.discountAmount,
          discountReason,
          extraChargeAmount: finalCalc.extraChargeAmount,
          extraChargeReason,
          depositAmount: finalCalc.depositAmount,
          depositServiceTitle:
            finalCalc.depositAmount > 0 ? servicesDisplayTitle : undefined,
          applyTax,
          taxAmount: finalCalc.taxAmount,
          creditFeeTotal: finalCalc.creditFeeTotal,
          invoiceFinalTotal: finalCalc.finalTotal,
          paidSum: finalCalc.paidSum,
          remaining: finalCalc.remaining,
          validationError: finalCalc.validationError,
          description,
          payments: enrichedPayments,
        },
      };

      return {
        data: {
          status: "DRAFT_READY",
          validationError: finalCalc.validationError,
          matchedClient: clientName,
          servicesCount: resolvedServices.length,
          services: resolvedServices.map((s) => ({
            service: `${s.serviceTitle} - ${s.subServiceTitle}`,
            priceToman: s.finalPrice,
            therapist: s.therapistName || null,
            consumables: s.consumables.map((c) => ({
              name: c.productName,
              quantity: c.quantity,
              unit: c.unit,
              sellingPriceToman: c.sellingPrice,
              source: c.sourceLabel,
              lowStock: c.availableStock < c.quantity,
            })),
          })),
          totalConsumablesCount,
          servicesSumToman: finalCalc.servicesSum,
          consumablesSellSumToman: finalCalc.consumablesSellSum,
          discountAmountToman: finalCalc.discountAmount,
          extraChargeAmountToman: finalCalc.extraChargeAmount,
          depositAmountToman: finalCalc.depositAmount,
          creditFeeTotalToman: finalCalc.creditFeeTotal,
          invoiceFinalTotalToman: finalCalc.finalTotal,
          paidSumToman: finalCalc.paidSum,
          remainingToman: finalCalc.remaining,
          payments: enrichedPayments,
        },
        draftAction,
      };
    }

    default:
      return { data: { error: `ابزار ${name} یافت نشد.` } };
  }
}
