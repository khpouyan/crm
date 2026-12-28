import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { prisma } from "@/lib/core/prisma";
import {
  hasPermission,
  buildProvidedServiceScopeFilter,
  type StaffAccessProfile,
} from "@/lib/permissions";
import { findBestMatches, normalizePersianText } from "@/lib/ai/fuzzy-match";

export interface ClinicToolContext {
  clinicId: string;
  clinicUserId: string;
  clinicUser: StaffAccessProfile;
}

export type DraftAction =
  | {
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
  | {
      type: "CREATE_SERVICE";
      title: string;
      summary: string;
      payload: {
        clientId: string;
        clientName: string;
        subServiceId: string;
        subServiceTitle: string;
        therapistId?: string;
        therapistName?: string;
        finalPrice: number;
        description?: string;
      };
    };

export interface ToolExecutionResult {
  data: unknown;
  draftAction?: DraftAction;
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
        "آماده‌سازی پیش‌نویس ثبت پرونده جدید برای یک مراجع (فقط کارت تایید می‌سازد).",
      parameters: {
        type: "object",
        properties: {
          fullName: { type: "string", description: "نام و نام خانوادگی مراجع" },
          phone: { type: "string", description: "شماره موبایل ۱۱ رقمی" },
          gender: { type: "string", enum: ["MALE", "FEMALE", "NONE"] },
          notes: { type: "string" },
        },
        required: ["fullName", "phone"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_create_service",
      description:
        "آماده‌سازی پیش‌نویس ثبت خدمت انجام‌شده و فاکتور برای یک مراجع موجود (با جستجوی فازی نام مراجع و خدمت).",
      parameters: {
        type: "object",
        properties: {
          clientQuery: {
            type: "string",
            description: "نام، شماره موبایل یا شماره پرونده مراجع",
          },
          serviceQuery: {
            type: "string",
            description: "نام خدمت یا زیرسرویس انجام‌شده (مثلا بوتاکس پیشانی)",
          },
          therapistQuery: {
            type: "string",
            description: "نام پزشک یا اپراتور انجام‌دهنده در صورت ذکر شدن",
          },
          customPrice: {
            type: "number",
            description: "مبلغ دلخواه به تومان در صورتی که کاربر مبلغ خاصی گفته باشد",
          },
          description: { type: "string", description: "توضیحات تکمیلی" },
        },
        required: ["clientQuery", "serviceQuery"],
      },
    },
  },
];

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

  // Fallback: جستجوی فازی روی مراجعین کلینیک برای جبران خطای شنیداری Whisper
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
      const phone = String(args.phone || "").trim();
      const gender =
        args.gender === "MALE" || args.gender === "FEMALE" ? args.gender : "NONE";
      const notes = args.notes ? String(args.notes).trim() : undefined;

      if (!fullName || !phone) {
        return { data: { error: "نام کامل و شماره موبایل الزامی است." } };
      }

      const draftAction: DraftAction = {
        type: "CREATE_CLIENT",
        title: "تایید ثبت پرونده مراجع جدید",
        summary: `پرونده برای «${fullName}» با شماره موبایل ${phone} آماده ثبت است.`,
        payload: { fullName, phone, gender, notes },
      };

      return {
        data: { status: "DRAFT_READY", message: "پیش‌نویس ثبت پرونده آماده شد." },
        draftAction,
      };
    }

    case "prepare_create_service": {
      if (!hasPermission(ctx.clinicUser, "finance.accounting")) {
        return {
          data: {
            error: "شما مجوز ثبت خدمت و فاکتور (finance.accounting) را ندارید.",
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
      const description = args.description
        ? String(args.description).trim()
        : undefined;

      const [clientMatches, allSubServices, therapists] = await Promise.all([
        fuzzyFindClients(ctx.clinicId, clientQuery),
        prisma.subService.findMany({
          where: { service: { clinicId: ctx.clinicId } },
          select: {
            id: true,
            title: true,
            price: true,
            service: { select: { title: true } },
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
      ]);

      const bestClient = clientMatches[0]?.item;
      if (!bestClient) {
        return {
          data: {
            error: `مراجعی نزدیک به «${clientQuery}» در کلینیک پیدا نشد. ابتدا پرونده او را ثبت کنید.`,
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

      const clientName =
        bestClient.fullName || bestClient.user.fullName || "بدون نام";
      const subServiceTitle = `${bestSubService.service.title} - ${bestSubService.title}`;
      const finalPrice = customPrice ?? bestSubService.price;

      const draftAction: DraftAction = {
        type: "CREATE_SERVICE",
        title: "تایید ثبت خدمت و صدور فاکتور",
        summary: `خدمت «${subServiceTitle}» برای «${clientName}» به مبلغ ${finalPrice.toLocaleString("fa-IR")} تومان آماده ثبت است.`,
        payload: {
          clientId: bestClient.id,
          clientName,
          subServiceId: bestSubService.id,
          subServiceTitle,
          therapistId: bestTherapist?.id,
          therapistName: bestTherapist?.name,
          finalPrice,
          description,
        },
      };

      return {
        data: {
          status: "DRAFT_READY",
          matchedClient: clientName,
          matchedService: subServiceTitle,
          finalPrice,
        },
        draftAction,
      };
    }

    default:
      return { data: { error: `ابزار ${name} یافت نشد.` } };
  }
}
