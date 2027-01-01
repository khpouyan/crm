// lib/ai/domain-packs.ts
// ماژول سرور-ساید پکیج‌های دامنه و روتر ترکیبی بهینه‌سازی توکن (در کامپوننت‌های کلاینت فقط با import type استفاده شود)
import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { CLINIC_INTERNAL_TOOLS } from "@/lib/ai/clinic-tools";
import { normalizePersianText } from "@/lib/ai/fuzzy-match";

export type AiDomainKey =
  | "REPORTS"
  | "CLIENTS"
  | "INVOICE"
  | "INVENTORY"
  | "CATALOG"
  | "APPOINTMENTS";

export type ClinicAiOptimizationMode = "AUTO" | "MANUAL" | "FULL";

export type AiRoutingSource =
  | "FULL_MODE"
  | "MANUAL_CHIPS"
  | "QUICK_HINT"
  | "AUTO_KEYWORDS"
  | "HISTORY_CONTINUITY"
  | "DEFAULT_DOMAINS"
  | "CORE_WITH_FALLBACK"
  | "MANUAL_REQUIRED";

export interface ClinicAiConfig {
  optimizationMode: ClinicAiOptimizationMode;
  requireDomainSelection: boolean;
  allowAutoFallback: boolean;
  showTokenEstimates: boolean;
  maxHistoryMessages: number;
  defaultDomains: AiDomainKey[];
}

export const ALL_AI_DOMAINS: AiDomainKey[] = [
  "REPORTS",
  "CLIENTS",
  "INVOICE",
  "INVENTORY",
  "CATALOG",
  "APPOINTMENTS",
];

export const DEFAULT_CLINIC_AI_CONFIG: ClinicAiConfig = {
  optimizationMode: "AUTO",
  requireDomainSelection: false,
  allowAutoFallback: true,
  showTokenEstimates: true,
  maxHistoryMessages: 6,
  defaultDomains: [],
};

export interface AiDomainPackDefinition {
  key: AiDomainKey;
  title: string;
  shortTitle: string;
  description: string;
  toolNames: string[];
  promptRules: string;
}

export interface DomainPackSummary {
  key: AiDomainKey;
  title: string;
  shortTitle: string;
  description: string;
  estimatedTokens: number;
  toolsCount: number;
}

export const AI_DOMAIN_PACKS: Record<AiDomainKey, AiDomainPackDefinition> = {
  REPORTS: {
    key: "REPORTS",
    title: "گزارش‌ها",
    shortTitle: "گزارش‌ها",
    description:
      "گزارش درآمد و سود خالص (با کسر مصرفی‌ها)، کمیسیون و پرکیس پرسنل، نوبت‌های امروز و گزارش فروش/مصرف کالاها",
    toolNames: [
      "get_financial_summary",
      "get_staff_commission_report",
      "get_today_appointments",
      "get_inventory_sales_report",
      "get_inventory_service_usage",
    ],
    promptRules: `- درباره گزارش‌ها:
  1. برای گزارش درآمد، تعداد فاکتور و سود خالص از get_financial_summary و برای نوبت‌های امروز/فردا از get_today_appointments استفاده کن.
  2. در گزارش سود (get_financial_summary)، تفکیک درآمد خدمات، هزینه خرید کالاهای مصرفی خدمات (و در صورت غیرصفر بودن: تخفیف‌ها، ضایعات/خروج دستی انبار، کارمزد اعتباری) و سود خالص نهایی پس از کسر مصرفی‌ها را شفاف اعلام کن.
  3. برای گزارش کمیسیون، پرکیس و سهم درمانگر/دستیار/معرف/کلینیک از get_staff_commission_report استفاده کن و سهم هر پرسنل و جمع سهم پرسنل و کلینیک را کوتاه و شفاف گزارش بده.
  4. برای گزارش تفکیکی کالاهای انبار از get_inventory_sales_report و برای مصرف کالا در خدمات از get_inventory_service_usage استفاده کن.`,
  },
  CLIENTS: {
    key: "CLIENTS",
    title: "پرونده و مراجعین",
    shortTitle: "پرونده",
    description:
      "جستجوی مراجع و ثبت پرونده جدید (بررسی هم‌نام، موبایل، کد ملی، تاریخ تولد و معرف)",
    toolNames: ["search_clients", "prepare_create_client"],
    promptRules: `- درباره ثبت پرونده (prepare_create_client):
  1. هرگز مقدار nickname را از خودت حدس نزن یا پر نکن؛ فقط وقتی کاربر صراحتا گفته باشد ارسال کن.
  2. اگر ابزار status: "NEEDS_NICKNAME" برگرداند، فقط در یک جمله کوتاه اسم مستعار مراجع جدید را بپرس و هیچ سوال دیگری درباره شماره، کد ملی، تاریخ تولد، جنسیت، معرف یا توضیحات نپرس.
  3. به محض دریافت اسم مستعار، بلافاصله دوباره prepare_create_client را با حفظ تمام اطلاعات قبلی تاریخچه (از جمله followUpRequest) + nickname جدید صدا بزن.
  4. مهم: اگر کاربر هم‌زمان با ساخت پرونده، درخواست انجام خدمت/فاکتور یا رزرو نوبت هم گفته، خلاصه دقیق مرحله بعدی را در فیلد followUpRequest بفرست تا بلافاصله پس از تایید پرونده، پیش‌نویس مرحله بعدی خودکار آماده شود.`,
  },
  INVOICE: {
    key: "INVOICE",
    title: "فاکتور و ثبت خدمت",
    shortTitle: "فاکتور",
    description:
      "ثبت یک یا چند خدمت در فاکتور، مصرفی‌های دیفالت/اضافی، تخفیف، بیعانه و پرداخت ترکیبی",
    toolNames: ["search_clients", "prepare_create_service"],
    promptRules: `- درباره ثبت خدمت و فاکتور (prepare_create_service):
  1. خدمات انجام‌شده را همیشه در آرایه services بفرست (یک یا چند خدمت هم‌زمان در یک فاکتور).
  2. مصرفی‌های دیفالت هر خدمت اصلی و زیرسرویس خودکار توسط سیستم اضافه و کسر می‌شوند؛ آن‌ها را در extraConsumables نگذار و فقط مصرفی اضافی ذکرشده توسط کاربر را بفرست.
  3. در پرداخت ترکیبی همه پرداخت‌ها را در آرایه payments بفرست و برای بخش «بقیه» مقدار isRemainder: true بگذار. اگر قیمت کل سرویس را نگفت، customPrice را خالی بگذار.
  4. پس از ساخت پیش‌نویس، خلاصه خدمات، مصرفی‌های دیفالت/اضافی لحاظ‌شده و مبلغ کل را خیلی کوتاه گزارش بده.
  5. اگر مراجع هنوز پرونده ندارد و کاربر مشخصاتش را گفته، ابتدا با prepare_create_client (همراه با پر کردن followUpRequest برای خدمات و پرداخت‌ها) پرونده بساز.`,
  },
  INVENTORY: {
    key: "INVENTORY",
    title: "انبار و کالاها",
    shortTitle: "انبار",
    description:
      "استعلام موجودی، کالاهای تمام‌شده/رو به اتمام، تعریف/ویرایش کالا، ورود و خروج انبار",
    toolNames: [
      "search_inventory_products",
      "get_low_stock_products",
      "prepare_create_product",
      "prepare_stock_in",
      "prepare_stock_out",
    ],
    promptRules: `- درباره انبار کالا:
  1. برای استعلام موجودی یک کالا از search_inventory_products و برای کالاهای تمام‌شده یا رو به اتمام از get_low_stock_products استفاده کن.
  2. برای تعریف یا ویرایش کالا از prepare_create_product، برای شارژ/ورود کالا از prepare_stock_in و برای کسر/خروج دستی از prepare_stock_out استفاده کن.
  3. در prepare_stock_in فیلد purchasePrice قیمت هر واحد یا هر بسته است، نه جمع کل؛ اگر کاربر جمع کل گفت بر تعداد تقسیم کن و اگر نگفت خالی بگذار.
  4. اگر prepare_create_product وضعیت ALREADY_EXISTS برگرداند، بپرس قصد شارژ موجودی دارد یا ویرایش مشخصات کالا.`,
  },
  CATALOG: {
    key: "CATALOG",
    title: "خدمات و تعرفه مطب",
    shortTitle: "خدمات مطب",
    description:
      "مشاهده، تعریف و ویرایش سرویس‌ها و زیرسرویس‌های مطب (قیمت، مدت زمان، مالیات و مصرفی‌های پیش‌فرض)",
    toolNames: ["list_clinic_services", "prepare_upsert_service_catalog"],
    promptRules: `- درباره تعریف و مدیریت خدمات مطب (CATALOG):
  1. برای مشاهده لیست یا تعرفه خدمات موجود از list_clinic_services استفاده کن.
  2. برای تعریف خدمت جدید (همراه با زیرسرویس‌ها)، ویرایش خدمت موجود یا افزودن/تغییر قیمت زیرسرویس‌ها از prepare_upsert_service_catalog استفاده کن تا کارت تایید قابل ویرایش نمایش داده شود.
  3. اگر کاربر برای خدمت جدید هم‌زمان چند زیرسرویس با قیمت گفت، همه را یکجا در آرایه subServices بفرست.`,
  },
  APPOINTMENTS: {
    key: "APPOINTMENTS",
    title: "نوبت‌دهی و تقویم",
    shortTitle: "نوبت‌دهی",
    description:
      "استعلام وقت خالی، جستجو، ثبت، جابه‌جایی و لغو نوبت مراجعین متصل به شیفت پرسنل و اتاق‌ها",
    toolNames: [
      "search_clients",
      "search_appointments",
      "get_available_appointment_slots",
      "prepare_create_appointment",
      "prepare_cancel_appointment",
    ],
    promptRules: `- درباره نوبت‌دهی و تقویم (APPOINTMENTS):
  1. برای دیدن نوبت‌های یک روز، بازه زمانی یا یک مراجع/درمانگر از search_appointments و برای بررسی ساعت‌های خالی از get_available_appointment_slots استفاده کن.
  2. برای ثبت نوبت جدید یا جابه‌جایی نوبت از prepare_create_appointment و برای لغو نوبت از prepare_cancel_appointment استفاده کن.
  3. ساعت‌های فارسی مثل «۴ عصر» یا «۵ بعدازظهر» را به فرمت ۲۴ ساعته (16:00، 17:00) و برای «امروز/فردا/پس‌فردا» از dayOffset (0/1/2) استفاده کن.
  4. اگر در ثبت نوبت مراجع پرونده نداشت و مشخصاتش را کاربر گفته بود، با prepare_create_client (همراه با followUpRequest شامل جزئیات نوبت) پرونده بساز.`,
  },
};

export const LOAD_DOMAIN_META_TOOL: ChatCompletionTool = {
  type: "function",
  function: {
    name: "load_domain_tools",
    description:
      "باز کردن ابزارهای بخش مورد نیاز در صورت نبود ابزار مناسب در لیست فعلی (REPORTS=گزارش مالی/کمیسیون/فروش انبار، CLIENTS=جستجو/ثبت پرونده، INVOICE=ثبت خدمت و فاکتور، INVENTORY=موجودی/ورود/خروج/تعریف کالای انبار، CATALOG=تعریف و ویرایش سرویس‌های مطب، APPOINTMENTS=نوبت‌دهی/وقت خالی/ثبت و لغو نوبت).",
    parameters: {
      type: "object",
      properties: {
        domains: {
          type: "array",
          items: {
            type: "string",
            enum: [
              "REPORTS",
              "CLIENTS",
              "INVOICE",
              "INVENTORY",
              "CATALOG",
              "APPOINTMENTS",
            ],
          },
          description: "لیست بخش‌های مورد نیاز برای انجام درخواست کاربر",
        },
      },
      required: ["domains"],
    },
  },
};

export function isAiDomainKey(val: unknown): val is AiDomainKey {
  return (
    typeof val === "string" &&
    (ALL_AI_DOMAINS as string[]).includes(val.toUpperCase())
  );
}

/**
 * یکسان‌سازی و مرتب‌سازی ثابت دامنه‌ها (برای حفظ ترتیب قطعی ابزارها و حداکثر نرخ Prompt Caching)
 */
export function normalizeDomainList(raw: unknown): AiDomainKey[] {
  if (!Array.isArray(raw)) return [];
  const picked = new Set<AiDomainKey>();
  for (const item of raw) {
    if (typeof item === "string") {
      const upper = item.trim().toUpperCase();
      if (isAiDomainKey(upper)) {
        picked.add(upper);
      }
    }
  }
  return ALL_AI_DOMAINS.filter((d) => picked.has(d));
}

export function parseClinicAiConfig(raw: unknown): ClinicAiConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_CLINIC_AI_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const mode: ClinicAiOptimizationMode =
    obj.optimizationMode === "MANUAL" ||
    obj.optimizationMode === "FULL" ||
    obj.optimizationMode === "AUTO"
      ? obj.optimizationMode
      : DEFAULT_CLINIC_AI_CONFIG.optimizationMode;

  const rawMaxHistory = Number(obj.maxHistoryMessages);
  const maxHistoryMessages = Number.isFinite(rawMaxHistory)
    ? Math.min(12, Math.max(2, Math.round(rawMaxHistory)))
    : DEFAULT_CLINIC_AI_CONFIG.maxHistoryMessages;

  return {
    optimizationMode: mode,
    requireDomainSelection: Boolean(obj.requireDomainSelection),
    allowAutoFallback:
      obj.allowAutoFallback === undefined
        ? DEFAULT_CLINIC_AI_CONFIG.allowAutoFallback
        : Boolean(obj.allowAutoFallback),
    showTokenEstimates:
      obj.showTokenEstimates === undefined
        ? DEFAULT_CLINIC_AI_CONFIG.showTokenEstimates
        : Boolean(obj.showTokenEstimates),
    maxHistoryMessages,
    defaultDomains: normalizeDomainList(obj.defaultDomains),
  };
}

function estimateTextTokens(text: string): number {
  if (!text) return 0;
  let persianChars = 0;
  let otherChars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x0600 && code <= 0x06ff) {
      persianChars++;
    } else {
      otherChars++;
    }
  }
  return Math.ceil(persianChars / 2.2 + otherChars / 3.8);
}

function getToolName(tool: ChatCompletionTool): string {
  return tool.type === "function" ? tool.function.name : "";
}

const TOOL_BY_NAME = new Map<string, ChatCompletionTool>(
  CLINIC_INTERNAL_TOOLS.filter((t) => t.type === "function").map((t) => [
    getToolName(t),
    t,
  ])
);

/**
 * ساخت لیست ابزارهای فیلترشده بر اساس دامنه‌های فعال با ترتیب قطعی برای پایداری Prompt Cache
 */
export function getToolsForDomains(
  domains: AiDomainKey[],
  options?: { includeFallbackMetaTool?: boolean }
): ChatCompletionTool[] {
  const orderedDomains = normalizeDomainList(domains);
  const allowedNames = new Set<string>();
  for (const d of orderedDomains) {
    for (const name of AI_DOMAIN_PACKS[d].toolNames) {
      allowedNames.add(name);
    }
  }

  const selected = CLINIC_INTERNAL_TOOLS.filter((t) =>
    allowedNames.has(getToolName(t))
  );

  const hasAllDomains = orderedDomains.length === ALL_AI_DOMAINS.length;
  if (options?.includeFallbackMetaTool && !hasAllDomains) {
    selected.push(LOAD_DOMAIN_META_TOOL);
  }

  return selected;
}

/**
 * ساخت System Prompt کوتاه و ماژولار بر اساس دامنه‌های فعال
 */
export function buildClinicSystemPrompt(params: {
  clinicName: string;
  todayFa: string;
  staffName: string;
  staffRoleLabel: string;
  domains: AiDomainKey[];
  allowAutoFallback: boolean;
  strictManualMode?: boolean;
}): string {
  const orderedDomains = normalizeDomainList(params.domains);

  const corePrompt = `تو دستیار هوشمند داخلی کلینیک «${params.clinicName}» هستی.
امروز: ${params.todayFa}
کاربر فعلی: ${params.staffName} (${params.staffRoleLabel})
قوانین عمومی:
- پاسخ‌ها را کوتاه، دقیق، حرفه‌ای و به زبان فارسی روان بنویس و مبالغ را با جداکننده سه‌رقمی و واحد «تومان» نمایش بده.
- ورودی ممکن است از تبدیل صدا به متن آمده باشد و غلط املایی جزئی داشته باشد؛ ابزارها جستجوی فازی دارند.
- در مکالمه فارسی کلینیک، «۵۰۰ تومن» = 500000، «۱۰۰ تومن» = 100000 و «۱۸۰۰» = 1800000 تومان است. مبالغ را همیشه به تومان کامل به ابزار بفرست.
- هرگاه تمام اطلاعات لازم برای عملیات ثبتی در پیام یا تاریخچه گفتگو وجود داشت، سوال تایید متنی نپرس و بلافاصله ابزار prepare_* را فراخوانی کن تا کارت تایید نهایی نمایش داده شود.`;

  const domainSections = orderedDomains.map(
    (d) => AI_DOMAIN_PACKS[d].promptRules
  );

  const hasAll = orderedDomains.length === ALL_AI_DOMAINS.length;
  const fallbackInstruction =
    !hasAll && params.allowAutoFallback
      ? `- اگر ابزار مناسب درخواست کاربر در لیست فعلی نبود، بلافاصله ابزار load_domain_tools را با بخش مناسب صدا بزن (REPORTS/CLIENTS/INVOICE/INVENTORY/CATALOG/APPOINTMENTS) تا ابزارهای آن بخش فعال شوند.`
      : !hasAll && params.strictManualMode
      ? `- فقط ابزارهای بخش‌های انتخاب‌شده توسط کاربر (${
          orderedDomains.length > 0
            ? orderedDomains
                .map((d) => AI_DOMAIN_PACKS[d].shortTitle)
                .join("، ")
            : "هیچ بخشی انتخاب نشده"
        }) فعال هستند. اگر کاربر کاری خارج از این بخش‌ها خواست، خیلی کوتاه راهنمایی کن که دکمه بخش مربوطه را از نوار بالای کادر متن فعال کند.`
      : "";

  return [corePrompt, ...domainSections, fallbackInstruction]
    .filter(Boolean)
    .join("\n");
}

const CORE_PROMPT_SAMPLE_TOKENS = estimateTextTokens(
  buildClinicSystemPrompt({
    clinicName: "کلینیک زیبایی",
    todayFa: "پنجشنبه ۱۱ دی ۱۴۰۵",
    staffName: "پرسنل کلینیک",
    staffRoleLabel: "مدیر کلینیک",
    domains: [],
    allowAutoFallback: false,
  })
);

const META_TOOL_TOKENS = estimateTextTokens(
  JSON.stringify(LOAD_DOMAIN_META_TOOL)
);

/**
 * کاتالوگ وزن تقریبی توکن هر پکیج برای نمایش در صفحه دستیار و تنظیمات کلینیک
 */
export function getDomainPackCatalog(): {
  coreBaseTokens: number;
  fallbackMetaTokens: number;
  fullModeTokens: number;
  packs: DomainPackSummary[];
} {
  const packs: DomainPackSummary[] = ALL_AI_DOMAINS.map((key) => {
    const def = AI_DOMAIN_PACKS[key];
    const tools = def.toolNames
      .map((name) => TOOL_BY_NAME.get(name))
      .filter((t): t is ChatCompletionTool => Boolean(t));
    const tokens =
      estimateTextTokens(def.promptRules) +
      estimateTextTokens(JSON.stringify(tools));

    return {
      key,
      title: def.title,
      shortTitle: def.shortTitle,
      description: def.description,
      estimatedTokens: Math.round(tokens / 10) * 10,
      toolsCount: tools.length,
    };
  });

  const fullToolsTokens = estimateTextTokens(
    JSON.stringify(CLINIC_INTERNAL_TOOLS)
  );
  const fullRulesTokens = estimateTextTokens(
    ALL_AI_DOMAINS.map((d) => AI_DOMAIN_PACKS[d].promptRules).join("\n")
  );
  const fullModeTokens =
    Math.round(
      (CORE_PROMPT_SAMPLE_TOKENS + fullRulesTokens + fullToolsTokens) / 10
    ) * 10;

  return {
    coreBaseTokens: Math.round(CORE_PROMPT_SAMPLE_TOKENS / 10) * 10,
    fallbackMetaTokens: Math.round(META_TOOL_TOKENS / 10) * 10,
    fullModeTokens,
    packs,
  };
}

interface KeywordRule {
  strong: string[];
  medium: string[];
}

const DOMAIN_KEYWORDS: Record<AiDomainKey, KeywordRule> = {
  REPORTS: {
    strong: [
      "گزارش",
      "درآمد",
      "درامد",
      "سود",
      "آمار",
      "امار",
      "فروش کالا",
      "مصرف کالا",
      "عملکرد",
      "چقدر فروخت",
      "چقدر درآورد",
      "چقدر درامد",
      "هزینه مصرفی",
      "فروش ناخالص",
      "کمیسیون",
      "کمسیون",
      "پرکیس",
      "پورسانت",
      "سهم پزشک",
      "سهم دکتر",
      "سهم درمانگر",
      "سهم پرسنل",
      "سهم دستیار",
      "سهم معرف",
      "سهم کلینیک",
      "کارکرد پرسنل",
    ],
    medium: ["امروز", "هفته", "ماه", "خلاصه", "مجموع"],
  },
  CLIENTS: {
    strong: [
      "پرونده",
      "ثبت نام",
      "تشکیل پرونده",
      "اسم مستعار",
      "کد ملی",
      "کدملی",
      "تاریخ تولد",
      "معرف",
      "شماره پرونده",
      "جستجوی مراجع",
      "مراجع جدید",
    ],
    medium: ["مراجع", "بیمار", "مشتری", "موبایل", "شماره", "پیدا کن", "جستجو"],
  },
  INVOICE: {
    strong: [
      "فاکتور",
      "ثبت خدمت",
      "پرداخت",
      "کارتخوان",
      "کارت به کارت",
      "پوز",
      "اسنپ",
      "تارا",
      "ازکی",
      "اعتباری",
      "تخفیف",
      "بیعانه",
      "مالیات",
      "نقدی",
      "نقد",
      "انجام داد",
      "انجام داده",
      "زدیم",
      "تزریق کرد",
      "اضافه دریافتی",
    ],
    medium: [
      "خدمت",
      "سرویس",
      "زیرسرویس",
      "بوتاکس",
      "فیلر",
      "ژل",
      "لیزر",
      "مزو",
      "مزوتراپی",
      "هایفو",
      "فیشیال",
      "تزریق",
      "بقیه",
      "کیف پول",
      "درمانگر",
      "اپراتور",
      "پزشک",
      "دکتر",
    ],
  },
  INVENTORY: {
    strong: [
      "انبار",
      "موجودی",
      "تمام شده",
      "تموم شده",
      "رو به اتمام",
      "ورود کالا",
      "ورود به انبار",
      "خروج کالا",
      "خروج از انبار",
      "کسر از انبار",
      "شارژ انبار",
      "شارژ موجودی",
      "تعریف کالا",
      "ویرایش کالا",
      "ضایعات",
      "تاریخ انقضا",
      "انقضا",
      "نقطه هشدار",
      "کسری",
    ],
    medium: [
      "کالا",
      "محصول",
      "مصرفی",
      "سرنگ",
      "جعبه",
      "بسته",
      "رول",
      "پک",
      "خریدیم",
      "خریدم",
      "بچ",
      "واحد مصرف",
    ],
  },
  CATALOG: {
    strong: [
      "تعریف خدمت",
      "تعریف سرویس",
      "ساخت خدمت",
      "ساخت سرویس",
      "ایجاد خدمت",
      "ایجاد سرویس",
      "خدمت جدید",
      "سرویس جدید",
      "زیرسرویس جدید",
      "زیر سرویس جدید",
      "افزودن سرویس",
      "افزودن خدمت",
      "افزودن زیرسرویس",
      "اضافه کردن سرویس",
      "اضافه کردن خدمت",
      "اضافه کردن زیرسرویس",
      "ویرایش سرویس",
      "ویرایش خدمت",
      "ویرایش زیرسرویس",
      "تغییر قیمت",
      "لیست خدمات",
      "لیست سرویس",
      "کاتالوگ خدمات",
      "تعرفه خدمات",
      "تعرفه سرویس",
      "مصرفی پیش فرض",
      "مصرفی دیفالت",
    ],
    medium: ["زیرسرویس", "زیر سرویس", "تعرفه", "مدت زمان", "اتاق خصوصی"],
  },
  APPOINTMENTS: {
    strong: [
      "نوبت",
      "نوبتها",
      "نوبت ها",
      "نوبت دهی",
      "ثبت نوبت",
      "رزرو نوبت",
      "رزرو وقت",
      "وقت خالی",
      "تایم خالی",
      "ساعت خالی",
      "لغو نوبت",
      "کنسل نوبت",
      "کنسل کردن نوبت",
      "جابجایی نوبت",
      "تغییر نوبت",
      "نوبت جدید",
      "وقت بذار",
      "وقت بگذار",
      "وقت بگیر",
      "نوبت بذار",
      "نوبت بگذار",
      "نوبت بگیر",
      "نوبت بزن",
      "تقویم",
    ],
    medium: ["رزرو", "ساعت", "فردا", "پس فردا", "اتاق", "شیفت", "وقت"],
  },
};

const NORMALIZED_KEYWORDS: Record<
  AiDomainKey,
  { strong: string[]; medium: string[] }
> = {
  REPORTS: {
    strong: DOMAIN_KEYWORDS.REPORTS.strong.map(normalizePersianText),
    medium: DOMAIN_KEYWORDS.REPORTS.medium.map(normalizePersianText),
  },
  CLIENTS: {
    strong: DOMAIN_KEYWORDS.CLIENTS.strong.map(normalizePersianText),
    medium: DOMAIN_KEYWORDS.CLIENTS.medium.map(normalizePersianText),
  },
  INVOICE: {
    strong: DOMAIN_KEYWORDS.INVOICE.strong.map(normalizePersianText),
    medium: DOMAIN_KEYWORDS.INVOICE.medium.map(normalizePersianText),
  },
  INVENTORY: {
    strong: DOMAIN_KEYWORDS.INVENTORY.strong.map(normalizePersianText),
    medium: DOMAIN_KEYWORDS.INVENTORY.medium.map(normalizePersianText),
  },
  CATALOG: {
    strong: DOMAIN_KEYWORDS.CATALOG.strong.map(normalizePersianText),
    medium: DOMAIN_KEYWORDS.CATALOG.medium.map(normalizePersianText),
  },
  APPOINTMENTS: {
    strong: DOMAIN_KEYWORDS.APPOINTMENTS.strong.map(normalizePersianText),
    medium: DOMAIN_KEYWORDS.APPOINTMENTS.medium.map(normalizePersianText),
  },
};

/**
 * تشخیص سریع و بدون هزینه توکنِ یک یا چند بخش مرتبط با پیام فارسی کاربر
 */
export function detectDomainsFromMessage(
  userText: string,
  previousDomains: AiDomainKey[] = []
): { domains: AiDomainKey[]; usedHistory: boolean } {
  const cleanText = normalizePersianText(userText);
  const wordsCount = cleanText
    ? cleanText.split(/\s+/).filter(Boolean).length
    : 0;

  const scores: Record<AiDomainKey, number> = {
    REPORTS: 0,
    CLIENTS: 0,
    INVOICE: 0,
    INVENTORY: 0,
    CATALOG: 0,
    APPOINTMENTS: 0,
  };

  for (const domain of ALL_AI_DOMAINS) {
    const kw = NORMALIZED_KEYWORDS[domain];
    for (const phrase of kw.strong) {
      if (phrase && cleanText.includes(phrase)) {
        scores[domain] += 3;
      }
    }
    for (const phrase of kw.medium) {
      if (phrase && cleanText.includes(phrase)) {
        scores[domain] += 2;
      }
    }
  }

  const maxScore = Math.max(...Object.values(scores));
  const matched = ALL_AI_DOMAINS.filter((d) => scores[d] >= 2);
  const safePrev = normalizeDomainList(previousDomains);

  if (matched.length === 0 && safePrev.length > 0) {
    return { domains: safePrev, usedHistory: true };
  }

  if (wordsCount <= 5 && maxScore < 3 && safePrev.length > 0) {
    return {
      domains: normalizeDomainList([...safePrev, ...matched]),
      usedHistory: true,
    };
  }

  if (maxScore >= 5 && matched.length > 1) {
    const focused = ALL_AI_DOMAINS.filter((d) => scores[d] >= 3);
    if (focused.length > 0) {
      return { domains: focused, usedHistory: false };
    }
  }

  return { domains: matched, usedHistory: false };
}

export interface DomainRoutingDecision {
  domains: AiDomainKey[];
  source: AiRoutingSource;
  includeFallbackMetaTool: boolean;
  strictManualMode: boolean;
  needsManualSelection: boolean;
}

/**
 * تصمیم‌گیری یکپارچه درباره دامنه‌های ارسالی بر اساس تنظیمات کلینیک، دکمه‌های انتخابی کاربر، تگ دستور آماده و متن پیام
 */
export function resolveEffectiveDomains(params: {
  config: ClinicAiConfig;
  userText: string;
  selectedDomains?: AiDomainKey[];
  previousDomains?: AiDomainKey[];
  domainHint?: AiDomainKey[];
}): DomainRoutingDecision {
  const { config, userText } = params;
  const manualChips = normalizeDomainList(params.selectedDomains);
  const quickHint = normalizeDomainList(params.domainHint);
  const prevDomains = normalizeDomainList(params.previousDomains);
  const defaultDomains = normalizeDomainList(config.defaultDomains);

  if (config.optimizationMode === "FULL") {
    return {
      domains: [...ALL_AI_DOMAINS],
      source: "FULL_MODE",
      includeFallbackMetaTool: false,
      strictManualMode: false,
      needsManualSelection: false,
    };
  }

  if (quickHint.length > 0) {
    return {
      domains: quickHint,
      source: "QUICK_HINT",
      includeFallbackMetaTool: config.allowAutoFallback,
      strictManualMode: !config.allowAutoFallback,
      needsManualSelection: false,
    };
  }

  if (manualChips.length > 0) {
    return {
      domains: manualChips,
      source: "MANUAL_CHIPS",
      includeFallbackMetaTool: config.allowAutoFallback,
      strictManualMode: !config.allowAutoFallback,
      needsManualSelection: false,
    };
  }

  if (config.optimizationMode === "MANUAL") {
    if (config.requireDomainSelection) {
      return {
        domains: [],
        source: "MANUAL_REQUIRED",
        includeFallbackMetaTool: false,
        strictManualMode: true,
        needsManualSelection: true,
      };
    }

    if (prevDomains.length > 0) {
      return {
        domains: prevDomains,
        source: "HISTORY_CONTINUITY",
        includeFallbackMetaTool: config.allowAutoFallback,
        strictManualMode: !config.allowAutoFallback,
        needsManualSelection: false,
      };
    }

    if (defaultDomains.length > 0) {
      return {
        domains: defaultDomains,
        source: "DEFAULT_DOMAINS",
        includeFallbackMetaTool: config.allowAutoFallback,
        strictManualMode: !config.allowAutoFallback,
        needsManualSelection: false,
      };
    }

    return {
      domains: config.allowAutoFallback ? [] : [...ALL_AI_DOMAINS],
      source: "CORE_WITH_FALLBACK",
      includeFallbackMetaTool: config.allowAutoFallback,
      strictManualMode: !config.allowAutoFallback,
      needsManualSelection: false,
    };
  }

  const detected = detectDomainsFromMessage(userText, prevDomains);
  if (detected.domains.length > 0) {
    return {
      domains: detected.domains,
      source: detected.usedHistory ? "HISTORY_CONTINUITY" : "AUTO_KEYWORDS",
      includeFallbackMetaTool: config.allowAutoFallback,
      strictManualMode: false,
      needsManualSelection: false,
    };
  }

  if (defaultDomains.length > 0) {
    return {
      domains: defaultDomains,
      source: "DEFAULT_DOMAINS",
      includeFallbackMetaTool: config.allowAutoFallback,
      strictManualMode: false,
      needsManualSelection: false,
    };
  }

  return {
    domains: config.allowAutoFallback ? [] : [...ALL_AI_DOMAINS],
    source: "CORE_WITH_FALLBACK",
    includeFallbackMetaTool: config.allowAutoFallback,
    strictManualMode: false,
    needsManualSelection: false,
  };
}
