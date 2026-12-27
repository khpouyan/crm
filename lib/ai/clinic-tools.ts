import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { prisma } from "@/lib/core/prisma";
import {
  hasPermission,
  buildProvidedServiceScopeFilter,
  type StaffAccessProfile,
} from "@/lib/permissions";

export interface ClinicToolContext {
  clinicId: string;
  clinicUserId: string;
  clinicUser: StaffAccessProfile;
}

export interface DraftAction {
  type: "CREATE_CLIENT";
  title: string;
  summary: string;
  payload: {
    fullName: string;
    phone: string;
    gender?: "MALE" | "FEMALE" | "NONE";
    notes?: string;
  };
}

export interface ToolExecutionResult {
  data: unknown;
  draftAction?: DraftAction;
}

/**
 * تعریف Toolها برای ارسال به مدل زبانی (OpenAI SDK)
 */
export const CLINIC_INTERNAL_TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description:
        "جستجوی مراجعین کلینیک بر اساس نام، شماره موبایل یا شماره پرونده برای مشاهده سوابق و موجودی کیف پول.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "نام، بخشی از نام خانوادگی، شماره موبایل یا شماره پرونده",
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
              "تعداد روزهای گذشته از امروز برای محاسبه گزارش (مثلا 1 برای امروز، 7 برای هفته اخیر، 30 برای ماه اخیر). پیش‌فرض 30.",
          },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_low_stock_products",
      description:
        "دریافت لیست کالاهای مصرفی انبار کلینیک که موجودی فعلی آن‌ها برابر یا کمتر از حداقل موجودی (alertThreshold) است.",
      parameters: {
        type: "object",
        properties: {},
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
        "آماده‌سازی پیش‌نویس ثبت پرونده جدید برای یک مراجع. این ابزار دیتابیس را تغییر نمی‌دهد و صرفا کارت تایید برای کاربر می‌سازد.",
      parameters: {
        type: "object",
        properties: {
          fullName: {
            type: "string",
            description: "نام و نام خانوادگی مراجع",
          },
          phone: {
            type: "string",
            description: "شماره موبایل ۱۱ رقمی با ۰۹ شروع شود",
          },
          gender: {
            type: "string",
            enum: ["MALE", "FEMALE", "NONE"],
            description: "جنسیت در صورت ذکر شدن توسط کاربر",
          },
          notes: {
            type: "string",
            description: "توضیحات تکمیلی یا یادداشت پرونده در صورت وجود",
          },
        },
        required: ["fullName", "phone"],
      },
    },
  },
];

/**
 * اجرای امن ابزار بر اساس نام، آرگومان‌ها و مجوزهای پرسنل لاگین‌شده
 */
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
      if (!query) {
        return { data: { clients: [] } };
      }
      const numericFileNumber = /^\d+$/.test(query) ? Number(query) : undefined;

      const clients = await prisma.client.findMany({
        where: {
          clinicId: ctx.clinicId,
          OR: [
            { fullName: { contains: query, mode: "insensitive" } },
            { user: { fullName: { contains: query, mode: "insensitive" } } },
            { user: { phone: { contains: query } } },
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

      return {
        data: {
          clients: clients.map((c) => ({
            id: c.id,
            fullName: c.fullName || c.user.fullName || "بدون نام",
            phone: c.user.phone,
            fileNumber: c.fileNumber,
            walletBalanceToman: c.walletBalance,
            totalServices: c._count.providedServices,
            totalAppointments: c._count.appointments,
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
      const fromDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);

      const scopeFilter = buildProvidedServiceScopeFilter(ctx.clinicUser);

      const [invoiceAgg, serviceAgg] = await Promise.all([
        prisma.invoice.aggregate({
          where: {
            clinicId: ctx.clinicId,
            createdAt: { gte: fromDate },
          },
          _count: { id: true },
          _sum: {
            totalAmount: true,
            paidAmount: true,
            discountAmount: true,
          },
        }),
        prisma.providedService.aggregate({
          where: {
            client: { clinicId: ctx.clinicId },
            performedAt: { gte: fromDate },
            ...scopeFilter,
          },
          _count: { id: true },
          _sum: {
            finalPrice: true,
            clinicNetProfit: true,
          },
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
        return {
          data: { error: "شما مجوز مشاهده موجودی انبار را ندارید." },
        };
      }

      const products = await prisma.clinicProduct.findMany({
        where: { clinicId: ctx.clinicId },
        include: {
          batches: {
            where: { quantity: { gt: 0 } },
            select: { quantity: true },
          },
        },
      });

      const lowStock = products
        .map((p) => {
          const currentStock = p.batches.reduce((sum, b) => sum + b.quantity, 0);
          return {
            id: p.id,
            name: p.name,
            unit: p.unit,
            currentStock,
            alertThreshold: p.alertThreshold,
          };
        })
        .filter((p) => p.currentStock <= p.alertThreshold);

      return {
        data: {
          lowStockCount: lowStock.length,
          products: lowStock.slice(0, 15),
        },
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
      const phone = String(args.phone || "").trim();
      const gender =
        args.gender === "MALE" || args.gender === "FEMALE" ? args.gender : "NONE";
      const notes = args.notes ? String(args.notes).trim() : undefined;

      if (!fullName || !phone) {
        return {
          data: { error: "نام کامل و شماره موبایل برای ثبت پرونده الزامی است." },
        };
      }

      const draftAction: DraftAction = {
        type: "CREATE_CLIENT",
        title: "تایید ثبت پرونده مراجع جدید",
        summary: `پرونده برای «${fullName}» با شماره موبایل ${phone} آماده ثبت است.`,
        payload: { fullName, phone, gender, notes },
      };

      return {
        data: {
          status: "DRAFT_READY",
          message:
            "پیش‌نویس ثبت پرونده آماده شد و برای تایید به کاربر نمایش داده می‌شود.",
        },
        draftAction,
      };
    }

    default:
      return { data: { error: `ابزار ${name} یافت نشد.` } };
  }
}
