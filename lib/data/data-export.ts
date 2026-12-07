// lib/export/data-export.ts
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";

export type ExportEntityType =
  | "CLIENTS"
  | "APPOINTMENTS"
  | "INVOICES"
  | "INVENTORY_PRODUCTS"
  | "INVENTORY_STOCK_IN"
  | "INVENTORY_STOCK_OUT"
  | "INVENTORY_SALES";

export type ExportFormat = "XLSX" | "JSON";

export interface ExportFilters {
  from?: string;
  to?: string;
  serviceId?: string;
  staffId?: string;
}

export interface ExportPayloadResult {
  rows: Record<string, unknown>[];
  fileNamePrefix: string;
}

export async function checkClinicExportCapability(
  clinicId: string
): Promise<boolean> {
  if (!clinicId) return false;
  return hasClinicModuleAccess(clinicId, "data_export");
}

async function resolveAuthorizedClinicId(): Promise<string> {
  const cookieStore = await cookies();
  const clinicCookie =
    cookieStore.get("clinic_id")?.value ||
    cookieStore.get("active_clinic_id")?.value ||
    "";
  const sessionToken =
    cookieStore.get("clinic_session_token")?.value ||
    cookieStore.get("session_token")?.value ||
    "";

  if (sessionToken) {
    const session = await prisma.session.findUnique({
      where: { token: sessionToken },
      include: {
        user: {
          include: {
            clinicUsers: {
              where: { isActive: true, deletedAt: null },
            },
          },
        },
      },
    });

    if (session && session.expiresAt > new Date()) {
      const matched = clinicCookie
        ? session.user.clinicUsers.find((cu) => cu.clinicId === clinicCookie)
        : session.user.clinicUsers[0];
      if (matched) {
        return matched.clinicId;
      }
    }
  }

  if (clinicCookie) {
    const clinic = await prisma.clinic.findUnique({
      where: { id: clinicCookie },
      select: { id: true },
    });
    if (clinic) return clinic.id;
  }

  const fallbackClinic = await prisma.clinic.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  if (!fallbackClinic) {
    throw new Error("کلینیک فعالی برای دریافت خروجی یافت نشد.");
  }

  return fallbackClinic.id;
}

function parseDateRange(from?: string, to?: string) {
  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (from) {
    const start = new Date(from);
    if (!Number.isNaN(start.getTime())) {
      createdAtFilter.gte = start;
    }
  }
  if (to) {
    const end = new Date(to);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      createdAtFilter.lte = end;
    }
  }
  return Object.keys(createdAtFilter).length > 0 ? createdAtFilter : undefined;
}

export async function generateExportPayload(
  entity: ExportEntityType,
  _format: ExportFormat,
  filters: ExportFilters = {}
): Promise<ExportPayloadResult> {
  const clinicId = await resolveAuthorizedClinicId();
  const allowed = await checkClinicExportCapability(clinicId);
  if (!allowed) {
    throw new Error("دسترسی خروجی گرفتن برای این کلینیک فعال نیست.");
  }

  const dateFilter = parseDateRange(filters.from, filters.to);

  switch (entity) {
    case "CLIENTS": {
      const clients = await prisma.client.findMany({
        where: {
          clinicId,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          user: {
            select: { phone: true, nationalId: true, fullName: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return {
        fileNamePrefix: "clients",
        rows: clients.map((c) => ({
          شماره_پرونده: c.fileNumber ?? "",
          نام_و_نام_خانوادگی: c.fullName || c.user?.fullName || "",
          موبایل: c.user?.phone || "",
          کد_ملی: c.user?.nationalId || "",
          مانده_کیف_پول: c.walletBalance,
          تاریخ_ثبت: c.createdAt.toISOString(),
        })),
      };
    }

    case "APPOINTMENTS": {
      const appointments = await prisma.appointment.findMany({
        where: {
          clinicId,
          ...(filters.serviceId ? { serviceId: filters.serviceId } : {}),
          ...(filters.staffId ? { therapistId: filters.staffId } : {}),
          ...(dateFilter ? { date: dateFilter } : {}),
        },
        include: {
          client: { select: { fullName: true, fileNumber: true } },
          service: { select: { title: true } },
          subService: { select: { title: true } },
          therapist: { include: { user: { select: { fullName: true } } } },
        },
        orderBy: { date: "desc" },
      });

      return {
        fileNamePrefix: "appointments",
        rows: appointments.map((a) => ({
          مراجع: a.client?.fullName || "",
          شماره_پرونده: a.client?.fileNumber ?? "",
          خدمت: a.service?.title || "",
          زیرخدمت: a.subService?.title || "",
          درمانگر: a.therapist?.user?.fullName || "",
          تاریخ: a.date.toISOString().slice(0, 10),
          ساعت_شروع: a.startTime,
          وضعیت: a.status,
        })),
      };
    }

    case "INVOICES": {
      const invoices = await prisma.invoice.findMany({
        where: {
          clinicId,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          client: { select: { fullName: true, fileNumber: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return {
        fileNamePrefix: "invoices",
        rows: invoices.map((inv) => ({
          شماره_فاکتور: inv.invoiceNumber ?? inv.id,
          مراجع: inv.client?.fullName || "",
          شماره_پرونده: inv.client?.fileNumber ?? "",
          جمع_کل: inv.totalAmount,
          پرداخت_شده: inv.paidAmount,
          وضعیت: inv.status,
          تاریخ_ثبت: inv.createdAt.toISOString(),
        })),
      };
    }

    case "INVENTORY_PRODUCTS": {
      const products = await prisma.clinicProduct.findMany({
        where: { clinicId },
        include: { batches: true },
        orderBy: { name: "asc" },
      });

      return {
        fileNamePrefix: "inventory-products",
        rows: products.map((p) => {
          const totalQty = p.batches.reduce((acc, b) => acc + b.quantity, 0);
          return {
            نام_کالا: p.name,
            کد_کالا: p.code || "",
            واحد: p.unit,
            موجودی_فعلی: totalQty,
            حد_هشدار: p.alertThreshold,
          };
        }),
      };
    }

    case "INVENTORY_STOCK_IN": {
      const batches = await prisma.productBatch.findMany({
        where: {
          clinicProduct: { clinicId },
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          clinicProduct: { select: { name: true, unit: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return {
        fileNamePrefix: "inventory-stock-in",
        rows: batches.map((b) => ({
          نام_کالا: b.clinicProduct?.name || "",
          واحد: b.clinicProduct?.unit || "",
          مقدار_ورودی: b.initialQuantity || b.quantity,
          موجودی_باقی_مانده: b.quantity,
          قیمت_خرید: b.purchasePrice,
          تاریخ_ثبت: b.createdAt.toISOString(),
        })),
      };
    }

    case "INVENTORY_STOCK_OUT":
    case "INVENTORY_SALES": {
      const stockOuts = await prisma.inventoryStockOut.findMany({
        where: {
          clinicId,
          ...(filters.staffId ? { createdById: filters.staffId } : {}),
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          clinicProduct: { select: { name: true, unit: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return {
        fileNamePrefix:
          entity === "INVENTORY_SALES"
            ? "inventory-sales"
            : "inventory-stock-out",
        rows: stockOuts.map((s) => ({
          نام_کالا: s.clinicProduct?.name || "",
          واحد: s.clinicProduct?.unit || "",
          مقدار: s.quantity,
          بهای_تمام_شده: s.unitCost,
          قیمت_فروش: s.sellingPrice ?? "",
          بابت: s.reason || "",
          تاریخ_ثبت: s.createdAt.toISOString(),
        })),
      };
    }

    default:
      throw new Error("نوع خروجی پشتیبانی نمی‌شود.");
  }
}
