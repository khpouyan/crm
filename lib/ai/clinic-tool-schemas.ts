// lib/ai/clinic-tool-schemas.ts
import type { ChatCompletionTool } from "openai/resources/chat/completions";

const EXTRA_CONSUMABLES_SCHEMA = {
  type: "array",
  description: "فقط مصرفی‌های اضافی ذکرشده توسط کاربر (دیفالت‌ها خودکارند)",
  items: {
    type: "object",
    properties: {
      productQuery: { type: "string", description: "نام یا کد کالا" },
      quantity: { type: "number", description: "تعداد (پیش‌فرض 1)" },
      entryMode: {
        type: "string",
        enum: ["UNIT", "PACKAGE"],
        description: "UNIT=واحد مصرف، PACKAGE=بسته/جعبه/رول",
      },
      sellingPrice: {
        type: "number",
        description: "قیمت فروش واحد به تومان (اختیاری)",
      },
    },
    required: ["productQuery"],
  },
} as const;

const CATALOG_DEFAULT_CONSUMABLES_SCHEMA = {
  type: "array",
  description: "کالاهای مصرفی پیش‌فرض از انبار کلینیک (اختیاری)",
  items: {
    type: "object",
    properties: {
      productQuery: { type: "string", description: "نام یا کد کالا در انبار" },
      quantity: { type: "number", description: "مقدار مصرف پیش‌فرض (پیش‌فرض 1)" },
    },
    required: ["productQuery"],
  },
} as const;

export const CLINIC_INTERNAL_TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description: "جستجوی فازی مراجع با نام، اسم مستعار، موبایل یا شماره پرونده.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "نام، اسم مستعار، موبایل یا شماره پرونده",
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
        "گزارش مالی کلینیک شامل درآمد خدمات، بهای خرید کالاهای مصرفی، تخفیف‌ها، ضایعات/خروج دستی انبار و سود خالص نهایی.",
      parameters: {
        type: "object",
        properties: {
          daysBack: {
            type: "number",
            description: "تعداد روز اخیر (1 امروز، 7 هفته، 30 ماه). پیش‌فرض 30.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_staff_commission_report",
      description:
        "گزارش کمیسیون و پرکیس پرسنل (سهم درمانگر، دستیار، معرف و سهم کلینیک) بر اساس قوانین فعال کمیسیون با فیلتر تاریخ، پرسنل، نقش و خدمت.",
      parameters: {
        type: "object",
        properties: {
          daysBack: {
            type: "number",
            description: "تعداد روز اخیر (1 امروز، 7 هفته، 30 ماه). پیش‌فرض 30.",
          },
          fromJalali: { type: "string", description: "شروع شمسی YYYY/MM/DD" },
          toJalali: { type: "string", description: "پایان شمسی YYYY/MM/DD" },
          staffQuery: {
            type: "string",
            description: "نام پزشک، درمانگر، دستیار یا معرف (اختیاری)",
          },
          role: {
            type: "string",
            enum: ["ALL", "THERAPIST", "ASSISTANT", "REFERRER"],
            description:
              "ALL=همه نقش‌ها، THERAPIST=درمانگر، ASSISTANT=دستیار، REFERRER=معرف",
          },
          serviceQuery: {
            type: "string",
            description: "نام خدمت یا زیرسرویس (اختیاری)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_inventory_products",
      description: "جستجو و استعلام موجودی، انقضا و کسری کالاهای انبار.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "نام یا کد کالا (خالی = خلاصه لیست انبار)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_low_stock_products",
      description: "لیست کالاهای تمام‌شده یا رو به اتمام انبار.",
      parameters: {
        type: "object",
        properties: {
          filter: {
            type: "string",
            enum: ["ALL", "OUT_OF_STOCK", "LOW_ONLY"],
            description: "ALL=هر دو، OUT_OF_STOCK=صفر، LOW_ONLY=نزدیک اتمام",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_inventory_sales_report",
      description: "گزارش مالی هزینه مصرفی، فروش ناخالص و سود فروش کالاهای انبار.",
      parameters: {
        type: "object",
        properties: {
          daysBack: { type: "number", description: "روزهای اخیر (پیش‌فرض 30)" },
          fromJalali: { type: "string", description: "شروع شمسی YYYY/MM/DD" },
          toJalali: { type: "string", description: "پایان شمسی YYYY/MM/DD" },
          productQuery: { type: "string", description: "نام/کد کالا" },
          serviceQuery: { type: "string", description: "نام خدمت" },
          staffQuery: { type: "string", description: "نام پرسنل/درمانگر" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_inventory_service_usage",
      description: "گزارش مصرف کالاهای انبار در خدمات مراجعین.",
      parameters: {
        type: "object",
        properties: {
          daysBack: { type: "number", description: "روزهای اخیر (پیش‌فرض 30)" },
          productQuery: { type: "string", description: "نام کالا" },
          serviceQuery: { type: "string", description: "نام خدمت" },
          staffQuery: { type: "string", description: "نام درمانگر" },
          clientQuery: { type: "string", description: "نام مراجع" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_create_product",
      description: "پیش‌نویس تعریف یا ویرایش کالای انبار (کارت تایید).",
      parameters: {
        type: "object",
        properties: {
          mode: {
            type: "string",
            enum: ["CREATE", "UPDATE"],
            description: "CREATE=جدید (پیش‌فرض)، UPDATE=ویرایش",
          },
          existingProductQuery: {
            type: "string",
            description: "نام/کد کالای فعلی در حالت UPDATE",
          },
          name: { type: "string", description: "نام کالا" },
          code: { type: "string", description: "کد کالا (اختیاری)" },
          unit: { type: "string", description: "واحد مصرف (سرنگ/عدد/سی‌سی)" },
          packageUnit: { type: "string", description: "واحد بسته (جعبه/رول/پک)" },
          unitsPerPackage: { type: "number", description: "تعداد واحد در هر بسته" },
          alertThreshold: { type: "number", description: "نقطه هشدار (پیش‌فرض 5)" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_stock_in",
      description: "پیش‌نویس ورود/شارژ کالا به انبار (ثبت بچ جدید).",
      parameters: {
        type: "object",
        properties: {
          productQuery: { type: "string", description: "نام یا کد کالا" },
          entryMode: {
            type: "string",
            enum: ["PACKAGE", "UNIT"],
            description: "PACKAGE=بسته/جعبه/رول، UNIT=واحد مصرف",
          },
          quantity: { type: "number", description: "تعداد ورودی" },
          purchasePrice: {
            type: "number",
            description: "قیمت خرید هر واحد یا هر بسته به تومان (نه جمع کل)",
          },
          sellingPrice: {
            type: "number",
            description: "قیمت فروش واحد/بسته به تومان (اختیاری)",
          },
          expirationDateJalali: {
            type: "string",
            description: "تاریخ انقضا شمسی YYYY/MM/DD",
          },
          exclusiveSubServiceQuery: {
            type: "string",
            description: "زیرسرویس اختصاصی (اختیاری)",
          },
          exclusiveTherapistQuery: {
            type: "string",
            description: "درمانگر اختصاصی (اختیاری)",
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
      description: "پیش‌نویس خروج دستی/ضایعات/فروش مستقیم کالا از انبار (FEFO).",
      parameters: {
        type: "object",
        properties: {
          productQuery: { type: "string", description: "نام یا کد کالا" },
          entryMode: {
            type: "string",
            enum: ["UNIT", "PACKAGE"],
            description: "UNIT=واحد مصرف (پیش‌فرض)، PACKAGE=بسته/جعبه",
          },
          quantity: { type: "number", description: "مقدار خروجی" },
          sellingPrice: {
            type: "number",
            description: "قیمت فروش هر واحد/بسته به تومان (فقط فروش مستقیم)",
          },
          reason: { type: "string", description: "علت خروج" },
        },
        required: ["productQuery", "quantity"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_today_appointments",
      description: "لیست نوبت‌های امروز یا روزهای آینده کلینیک.",
      parameters: {
        type: "object",
        properties: {
          dayOffset: {
            type: "number",
            description: "0=امروز، 1=فردا (تا 7). پیش‌فرض 0.",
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
        "پیش‌نویس ثبت پرونده مراجع با بررسی هم‌نام، موبایل، کد ملی و معرف. اگر کاربر هم‌زمان خدمت/فاکتور یا نوبت هم خواسته، آن را در followUpRequest بفرست.",
      parameters: {
        type: "object",
        properties: {
          fullName: { type: "string", description: "نام و نام خانوادگی کامل" },
          nickname: {
            type: "string",
            description: "اسم مستعار (فقط در صورت ذکر صریح کاربر؛ حدس نزن)",
          },
          gender: { type: "string", enum: ["FEMALE", "MALE"] },
          phone: { type: "string", description: "موبایل ۱۱ رقمی ایران" },
          noPhone: { type: "boolean", description: "true اگر گفت موبایل ندارد" },
          nationalId: { type: "string", description: "کد ملی ۱۰ رقمی" },
          noNationalId: { type: "boolean", description: "true اگر کد ملی ندارد" },
          birthDateJalali: {
            type: "string",
            description: "تاریخ تولد شمسی YYYY/MM/DD",
          },
          referrerQuery: {
            type: "string",
            description: "نام معرف (پرسنل/مراجع) یا نحوه آشنایی",
          },
          notes: { type: "string", description: "یادداشت پرونده" },
          followUpRequest: {
            type: "string",
            description:
              "خلاصه دقیق درخواست بعدی کاربر برای همین مراجع پس از ثبت پرونده (خدمات/پرداخت یا جزئیات نوبت شامل خدمت، تاریخ و ساعت) تا بلافاصله پس از تایید پرونده خودکار اجرا شود.",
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
        "پیش‌نویس فاکتور یک یا چند خدمت همراه با مصرفی دیفالت خودکار، مصرفی اضافی، تخفیف، بیعانه و پرداخت ترکیبی.",
      parameters: {
        type: "object",
        properties: {
          clientQuery: {
            type: "string",
            description: "نام، شناسه پرونده، موبایل یا شماره پرونده مراجع",
          },
          services: {
            type: "array",
            description: "لیست خدمات انجام‌شده در این فاکتور",
            items: {
              type: "object",
              properties: {
                serviceQuery: { type: "string", description: "نام خدمت/زیرسرویس" },
                customPrice: {
                  type: "number",
                  description: "قیمت دلخواه تومان (در غیر این صورت خالی)",
                },
                therapistQuery: {
                  type: "string",
                  description: "درمانگر این خدمت (اختیاری)",
                },
                extraConsumables: EXTRA_CONSUMABLES_SCHEMA,
              },
              required: ["serviceQuery"],
            },
          },
          therapistQuery: { type: "string", description: "درمانگر کلی فاکتور" },
          extraConsumables: EXTRA_CONSUMABLES_SCHEMA,
          discountAmount: { type: "number", description: "تخفیف کل (تومان)" },
          discountReason: { type: "string", description: "دلیل تخفیف" },
          extraChargeAmount: {
            type: "number",
            description: "اضافه‌دریافتی (تومان)",
          },
          extraChargeReason: { type: "string", description: "دلیل اضافه‌دریافتی" },
          depositAmount: {
            type: "number",
            description: "بیعانه شارژ کیف پول (تومان)",
          },
          applyTax: { type: "boolean", description: "اعمال مالیات؟" },
          description: { type: "string", description: "توضیحات فاکتور" },
          payments: {
            type: "array",
            description: "پرداخت‌های مراجع",
            items: {
              type: "object",
              properties: {
                method: {
                  type: "string",
                  enum: ["CASH", "POS", "CARD_TO_CARD", "WALLET", "CREDIT"],
                  description:
                    "CASH=نقد، POS=کارتخوان، CARD_TO_CARD=کارت‌به‌کارت، WALLET=کیف پول، CREDIT=اسنپ‌پی/تارا/ازکی",
                },
                amount: {
                  type: "number",
                  description: "مبلغ به تومان (برای بقیه: 0 و isRemainder=true)",
                },
                isRemainder: {
                  type: "boolean",
                  description: "true برای بخش «بقیه» مبلغ",
                },
                providerOrTerminalQuery: {
                  type: "string",
                  description: "نام دستگاه/بانک برای POS یا سرویس برای CREDIT",
                },
              },
              required: ["method"],
            },
          },
        },
        required: ["clientQuery", "services"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_clinic_services",
      description:
        "مشاهده کاتالوگ خدمات و زیرسرویس‌های تعریف‌شده مطب (قیمت، مدت زمان، مالیات و مصرفی‌های پیش‌فرض).",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "نام خدمت یا زیرسرویس برای جستجو (خالی = لیست کل خدمات)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_upsert_service_catalog",
      description:
        "پیش‌نویس تعریف یا ویرایش خدمت اصلی مطب و افزودن/ویرایش زیرسرویس‌ها (عنوان، قیمت، مدت زمان، مالیات، پرسنل مجاز و مصرفی‌های پیش‌فرض).",
      parameters: {
        type: "object",
        properties: {
          mode: {
            type: "string",
            enum: ["CREATE_SERVICE", "UPDATE_SERVICE", "UPSERT_SUBSERVICES"],
            description:
              "CREATE_SERVICE=ساخت خدمت جدید، UPDATE_SERVICE=ویرایش خدمت موجود، UPSERT_SUBSERVICES=افزودن/ویرایش زیرسرویس",
          },
          existingServiceQuery: {
            type: "string",
            description: "نام خدمت موجود در حالت UPDATE_SERVICE یا UPSERT_SUBSERVICES",
          },
          title: {
            type: "string",
            description: "عنوان خدمت اصلی (مثلاً بوتاکس، فیشیال، لیزر)",
          },
          durationMinutes: {
            type: "number",
            description: "مدت زمان خدمت به دقیقه (پیش‌فرض 30)",
          },
          prepBeforeMinutes: {
            type: "number",
            description: "زمان آماده‌سازی قبل از خدمت (دقیقه)",
          },
          restAfterMinutes: {
            type: "number",
            description: "زمان استراحت بعد از خدمت (دقیقه)",
          },
          taxEnabled: { type: "boolean", description: "مشمول مالیات؟" },
          requiresPrivacy: {
            type: "boolean",
            description: "نیاز به اتاق خصوصی؟",
          },
          assignedStaffQueries: {
            type: "array",
            items: { type: "string" },
            description: "نام پرسنل مجاز (اختیاری)",
          },
          defaultConsumables: CATALOG_DEFAULT_CONSUMABLES_SCHEMA,
          subServices: {
            type: "array",
            description: "لیست زیرسرویس‌ها",
            items: {
              type: "object",
              properties: {
                existingSubServiceQuery: {
                  type: "string",
                  description: "نام فعلی زیرسرویس هنگام ویرایش",
                },
                title: { type: "string", description: "عنوان زیرسرویس" },
                price: { type: "number", description: "قیمت به تومان کامل" },
                durationMinutes: {
                  type: "number",
                  description: "مدت اختصاصی (دقیقه)",
                },
                defaultConsumables: CATALOG_DEFAULT_CONSUMABLES_SCHEMA,
              },
              required: ["title"],
            },
          },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_appointments",
      description:
        "جستجو و مشاهده نوبت‌های ثبت‌شده کلینیک بر اساس تاریخ، امروز/فردا، چند روز آینده، نام مراجع یا درمانگر.",
      parameters: {
        type: "object",
        properties: {
          dateJalali: {
            type: "string",
            description: "تاریخ شمسی مشخص YYYY/MM/DD (اختیاری)",
          },
          dayOffset: {
            type: "number",
            description: "0=امروز، 1=فردا، 2=پس‌فردا (اگر dateJalali ندادی)",
          },
          daysAhead: {
            type: "number",
            description: "تعداد روزهای بازه جستجو (مثلاً 7 برای هفته آینده)",
          },
          clientQuery: {
            type: "string",
            description: "نام، موبایل یا شماره پرونده مراجع (اختیاری)",
          },
          therapistQuery: {
            type: "string",
            description: "نام پزشک یا درمانگر (اختیاری)",
          },
          includeCanceled: {
            type: "boolean",
            description: "نمایش نوبت‌های لغوشده؟ (پیش‌فرض false)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_available_appointment_slots",
      description:
        "استعلام زمان‌های خالی و قابل رزرو برای یک خدمت در یک تاریخ مشخص (با در نظر گرفتن شیفت کلینیک، شیفت پزشک و اتاق‌ها).",
      parameters: {
        type: "object",
        properties: {
          serviceQuery: {
            type: "string",
            description: "نام خدمت یا زیرسرویس",
          },
          dateJalali: {
            type: "string",
            description: "تاریخ شمسی YYYY/MM/DD (اختیاری)",
          },
          dayOffset: {
            type: "number",
            description: "0=امروز، 1=فردا، 2=پس‌فردا (در صورت نبود dateJalali)",
          },
          therapistQuery: {
            type: "string",
            description: "نام پزشک/درمانگر (اختیاری)",
          },
          spaceQuery: {
            type: "string",
            description: "نام اتاق یا فضا (اختیاری)",
          },
        },
        required: ["serviceQuery"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_create_appointment",
      description:
        "پیش‌نویس ثبت نوبت جدید یا ویرایش/جابه‌جایی نوبت موجود همراه با بررسی خودکار شیفت کلینیک، پزشک، اتاق و پیشنهاد زمان‌های آزاد.",
      parameters: {
        type: "object",
        properties: {
          appointmentId: {
            type: "string",
            description: "شناسه نوبت فعلی (فقط در حالت ویرایش یا جابه‌جایی)",
          },
          clientQuery: {
            type: "string",
            description: "نام، شناسه پرونده، موبایل یا شماره پرونده مراجع",
          },
          serviceQuery: {
            type: "string",
            description: "نام خدمت یا زیرسرویس",
          },
          dateJalali: {
            type: "string",
            description: "تاریخ شمسی YYYY/MM/DD (اختیاری)",
          },
          dayOffset: {
            type: "number",
            description: "0=امروز، 1=فردا، 2=پس‌فردا (اگر dateJalali ندادی)",
          },
          startTime: {
            type: "string",
            description: "ساعت شروع ۲۴ ساعته مثل 16:00 یا 10:30",
          },
          therapistQuery: {
            type: "string",
            description: "نام پزشک/درمانگر (اختیاری)",
          },
          spaceQuery: {
            type: "string",
            description: "نام اتاق/فضا (اختیاری)",
          },
          notes: { type: "string", description: "یادداشت نوبت (اختیاری)" },
        },
        required: ["startTime"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_cancel_appointment",
      description:
        "پیش‌نویس لغو یک نوبت فعال مراجع با بررسی وضعیت بیعانه و نمایش کارت تایید.",
      parameters: {
        type: "object",
        properties: {
          appointmentId: {
            type: "string",
            description: "شناسه دقیق نوبت (در صورت مشخص بودن از search_appointments)",
          },
          clientQuery: {
            type: "string",
            description: "نام، موبایل یا شماره پرونده مراجع",
          },
          dateJalali: {
            type: "string",
            description: "تاریخ شمسی نوبت YYYY/MM/DD (اختیاری)",
          },
          dayOffset: {
            type: "number",
            description: "0=امروز، 1=فردا (اختیاری)",
          },
          cancellationReason: {
            type: "string",
            description: "علت لغو نوبت (اختیاری)",
          },
        },
      },
    },
  },
];
