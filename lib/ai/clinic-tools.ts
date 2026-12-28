import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { prisma } from "@/lib/core/prisma";
import {
  hasPermission,
  buildProvidedServiceScopeFilter,
  type StaffAccessProfile,
} from "@/lib/permissions";
import { findBestMatches, normalizePersianText } from "@/lib/ai/fuzzy-match";
import { calculateInvoiceFinancials } from "@/lib/domain/accounting/invoice-calculator";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  isValidIranPhone,
  normalizeIranPhone,
} from "@/lib/localization/iranian-mobile";
import { toShamsi } from "@/lib/localization/persian-date";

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
        birthDateJalali?: string; // نمایشی برای کاربر
        birthDateWarning?: string; // هشدار وقتی تاریخ صوتی مبهم یا نامعتبر بوده است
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
        serviceId: string;
        subServiceId: string;
        subServiceTitle: string;
        therapistId?: string;
        therapistName?: string;
        finalPrice: number;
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
        description?: string;
        payments: DraftPaymentItem[];
      };
    };

export interface ToolExecutionResult {
  data: unknown;
  draftAction?: DraftAction;
}

/**
 * نرمال‌سازی سخت‌گیرانه فقط برای تشخیص هم‌نام واقعی
 * (تفاوت در نیم‌فاصله/فاصله/ي/ك/آ/پیشوندها را حذف می‌کند اما نام‌های متفاوت را ادغام نمی‌کند)
 */
function normalizeForHomonym(input: string): string {
  return normalizePersianText(input)
    .replace(/^(?:(?:سرکار|جناب)\s+)?(?:خانم|آقای|اقای|دکتر|مهندس)\s+/i, "")
    .replace(/^(?:خانم|آقای|اقای|دکتر|مهندس)\s+/i, "")
    .replace(/[آأإ]/g, "ا")
    .replace(/\s+/g, "");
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
 * تبدیل تاریخ شمسی (مثلا 1375/05/12) یا میلادی به ISO ساعت ۱۲ UTC
 * به همراه اعتبارسنجی بازگشت‌پذیر با toShamsi
 */
function parseJalaliOrIsoBirthDate(
  raw?: string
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

  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  if (y >= 1940 && y <= 2100) {
    const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    if (
      Number.isNaN(dateObj.getTime()) ||
      dateObj.getUTCFullYear() !== y ||
      dateObj.getUTCMonth() !== m - 1 ||
      dateObj.getUTCDate() !== d ||
      dateObj.getTime() > endOfToday.getTime()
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

  if (gy < 1940) return null;
  const dateObj = new Date(Date.UTC(gy, gm, gd, 12, 0, 0));
  if (Number.isNaN(dateObj.getTime()) || dateObj.getTime() > endOfToday.getTime()) {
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
            description: "تعداد روزهای گذشته (1 برای امروز، 7 هفته، 30 ماه). پیش‌فرض 30.",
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
        "دریافت لیست کالاهای مصرفی انبار که موجودی آن‌ها کمتر یا مساوی حد هشدار است.",
      parameters: { type: "object", properties: {} },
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
        "آماده‌سازی پیش‌نویس ثبت خدمت، فاکتور، تخفیف، اضافه‌دریافتی، بیعانه و پرداخت‌های تک‌مرحله‌ای یا ترکیبی (نقد، کارتخوان، کارت‌به‌کارت، کیف پول، اعتباری/اسنپ‌پی) با محاسبه خودکار کارمزد اعتباری و مالیات.",
      parameters: {
        type: "object",
        properties: {
          clientQuery: {
            type: "string",
            description: "نام، شماره موبایل یا شماره پرونده مراجع",
          },
          serviceQuery: {
            type: "string",
            description: "نام خدمت یا زیرسرویس انجام‌شده (مثلا بوتاکس)",
          },
          therapistQuery: {
            type: "string",
            description: "نام پزشک یا اپراتور انجام‌دهنده در صورت ذکر شدن",
          },
          customPrice: {
            type: "number",
            description:
              "مبلغ کل دلخواه خدمت به تومان کامل (فقط اگر کاربر قیمت خاصی گفت؛ در غیر این صورت خالی بگذار تا قیمت پیش‌فرض سرویس خوانده شود)",
          },
          discountAmount: {
            type: "number",
            description: "مبلغ تخفیف به تومان کامل در صورت ذکر شدن",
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
        required: ["clientQuery", "serviceQuery"],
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

export async function executeClinicTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  switch (name) {
    case "search_clients": {
      if (!hasPermission(ctx.clinicUser, "patients.view")) {
        return {
          data: { error: "شما مجوز مشاهده پرونده مراجعین (patients.view) را ندارید." },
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
            error: "شما مجوز مشاهده گزارش مالی (finance.visit_report) را ندارید.",
          },
        };
      }
      const daysBack = Math.min(Math.max(Number(args.daysBack || 30), 1), 365);
      const fromDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
      const scopeFilter = buildProvidedServiceScopeFilter(ctx.clinicUser);

      const [invoiceAgg, serviceAgg] = await Promise.all([
        prisma.invoice.aggregate({
          where: { clinicId: ctx.clinicId, createdAt: { gte: fromDate } },
          _count: { id: true },
          _sum: { totalAmount: true, paidAmount: true, discountAmount: true },
        }),
        prisma.providedService.aggregate({
          where: {
            client: { clinicId: ctx.clinicId },
            performedAt: { gte: fromDate },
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

    case "get_low_stock_products": {
      if (
        !hasPermission(ctx.clinicUser, "tools.inventory_view") &&
        !hasPermission(ctx.clinicUser, "finance.inventory")
      ) {
        return { data: { error: "شما مجوز مشاهده موجودی انبار را ندارید." } };
      }

      const products = await prisma.clinicProduct.findMany({
        where: { clinicId: ctx.clinicId },
        include: {
          batches: { where: { quantity: { gt: 0 } }, select: { quantity: true } },
        },
      });

      const lowStock = products
        .map((p) => ({
          id: p.id,
          name: p.name,
          unit: p.unit,
          currentStock: p.batches.reduce((sum, b) => sum + b.quantity, 0),
          alertThreshold: p.alertThreshold,
        }))
        .filter((p) => p.currentStock <= p.alertThreshold);

      return {
        data: { lowStockCount: lowStock.length, products: lowStock.slice(0, 15) },
      };
    }

    case "get_today_appointments": {
      if (!hasPermission(ctx.clinicUser, "appointments.view")) {
        return {
          data: { error: "شما مجوز مشاهده نوبت‌ها (appointments.view) را ندارید." },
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
          data: { error: "شما مجوز ثبت پرونده جدید (patients.create) را ندارید." },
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

      // ۱. اگر شماره موبایل وارد شده باشد، اعتبارسنجی و بررسی تکراری بودن انجام می‌شود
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

      // ۲. اعتبارسنجی کد ملی (رقم کنترل) و بررسی تکراری بودن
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

      // ۳. بررسی دقیق هم‌نام در کلینیک -> فقط دریافت اسم مستعار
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

      // ۴. الزام به داشتن شماره موبایل (مگر اینکه کاربر صراحتا گفته باشد شماره ندارد)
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

      // ۵. تبدیل تاریخ تولد شمسی — در صورت نامعتبر بودن، کارت مسدود نمی‌شود و کاربر در تقویم اصلاح می‌کند
      let birthDateIso: string | undefined;
      let birthDateJalali: string | undefined;
      let birthDateWarning: string | undefined;
      if (rawBirthDate) {
        const parsed = parseJalaliOrIsoBirthDate(rawBirthDate);
        if (parsed) {
          birthDateIso = parsed.iso;
          birthDateJalali = parsed.jalali;
        } else {
          birthDateWarning = `تاریخ تولد دریافت‌شده («${rawBirthDate}») معتبر نبود؛ لطفاً از تقویم زیر اصلاح کنید.`;
        }
      }

      // ۶. تشخیص معرف (پرسنل، مراجع موجود یا نحوه آشنایی مثل اینستاگرام)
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

      const clientQuery = String(args.clientQuery || "").trim();
      const serviceQuery = String(args.serviceQuery || "").trim();
      const therapistQuery = args.therapistQuery
        ? String(args.therapistQuery).trim()
        : "";
      const customPrice =
        typeof args.customPrice === "number" && args.customPrice > 0
          ? Math.round(args.customPrice)
          : undefined;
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

      const rawPayments = Array.isArray(args.payments)
        ? (args.payments as Array<{
            method?: PaymentMethodType;
            amount?: number;
            isRemainder?: boolean;
            providerOrTerminalQuery?: string;
          }>)
        : [];

      const [
        clinic,
        clientMatches,
        allSubServices,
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
          where: { service: { clinicId: ctx.clinicId } },
          select: {
            id: true,
            serviceId: true,
            title: true,
            price: true,
            service: { select: { title: true, taxEnabled: true } },
          },
        }),
        therapistQuery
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

      const subServiceMatches = findBestMatches(
        serviceQuery,
        allSubServices,
        (s) => `${s.service.title} ${s.title}`,
        0.5,
        3
      );
      const bestSubService = subServiceMatches[0]?.item;
      if (!bestSubService) {
        return {
          data: {
            error: `خدمتی نزدیک به «${serviceQuery}» در کاتالوگ کلینیک یافت نشد.`,
          },
        };
      }

      let bestTherapist: { id: string; name: string } | undefined;
      if (therapistQuery && therapists.length > 0) {
        const tMatch = findBestMatches(
          therapistQuery,
          therapists,
          (t) => t.user.fullName || "",
          0.55,
          1
        )[0];
        if (tMatch) {
          bestTherapist = {
            id: tMatch.item.id,
            name: tMatch.item.user.fullName || "پرسنل",
          };
        }
      }

      const finalPrice = customPrice ?? bestSubService.price;
      const subServiceTitle = `${bestSubService.service.title} - ${bestSubService.title}`;

      const preCalc = calculateInvoiceFinancials({
        services: [
          {
            finalPrice,
            taxEnabled: bestSubService.service.taxEnabled,
            consumables: [],
          },
        ],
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
        services: [
          {
            finalPrice,
            taxEnabled: bestSubService.service.taxEnabled,
            consumables: [],
          },
        ],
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

      const draftAction: DraftAction = {
        type: "CREATE_SERVICE",
        title: "تایید ثبت خدمت و فاکتور",
        summary: `خدمت «${subServiceTitle}» برای «${clientName}» — جمع کل با احتساب کارمزد/تخفیف: ${finalCalc.finalTotal.toLocaleString("fa-IR")} تومان`,
        payload: {
          clientId: bestClient.id,
          clientName,
          serviceId: bestSubService.serviceId,
          subServiceId: bestSubService.id,
          subServiceTitle,
          therapistId: bestTherapist?.id,
          therapistName: bestTherapist?.name,
          finalPrice,
          discountAmount: finalCalc.discountAmount,
          discountReason,
          extraChargeAmount: finalCalc.extraChargeAmount,
          extraChargeReason,
          depositAmount: finalCalc.depositAmount,
          depositServiceTitle:
            finalCalc.depositAmount > 0 ? subServiceTitle : undefined,
          applyTax,
          taxAmount: finalCalc.taxAmount,
          creditFeeTotal: finalCalc.creditFeeTotal,
          invoiceFinalTotal: finalCalc.finalTotal,
          paidSum: finalCalc.paidSum,
          remaining: finalCalc.remaining,
          description,
          payments: enrichedPayments,
        },
      };

      return {
        data: {
          status: "DRAFT_READY",
          validationError: finalCalc.validationError,
          matchedClient: clientName,
          matchedService: subServiceTitle,
          baseServicePrice: finalPrice,
          discountAmount: finalCalc.discountAmount,
          extraChargeAmount: finalCalc.extraChargeAmount,
          depositAmount: finalCalc.depositAmount,
          creditFeeTotal: finalCalc.creditFeeTotal,
          invoiceFinalTotal: finalCalc.finalTotal,
          paidSum: finalCalc.paidSum,
          remaining: finalCalc.remaining,
          payments: enrichedPayments,
        },
        draftAction,
      };
    }

    default:
      return { data: { error: `ابزار ${name} یافت نشد.` } };
  }
}
