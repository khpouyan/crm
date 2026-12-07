// app/clinic-dashboard/(dashboard)/queries.ts
"use server";

import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { startOfDay, endOfDay, subDays } from "date-fns";

export interface DashboardStats {
  clients: {
    yesterday: number;
    today: number;
  };
  services: {
    yesterday: number;
    today: number;
  };
  appointments: {
    today: number;
    tomorrow: number;
  };
  messages: {
    yesterday: number;
    today: number;
  };
}

export interface ClinicPackageData {
  planName: string | null;
  planExpiresAt: Date | null;
  daysRemaining: number;
  smsBalance: number;
  storageUsedMB: number;
  storageMaxMB: number;
}

export interface ModuleAccessData {
  moduleKey: string;
  moduleName: string;
  isEnabled: boolean;
  expiresAt: Date | null;
  daysRemaining: number | null;
}

export interface LowStockAlert {
  id: string;
  productName: string;
  currentQuantity: number;
  minStockLevel: number;
}

/**
 * آمار داشبورد: تعداد پرونده‌ها، سرویس‌ها، نوبت‌ها و پیام‌های دیروز و امروز
 */
export async function getDashboardStatsAction(): Promise<{
  success: boolean;
  stats?: DashboardStats;
  error?: string;
}> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const yesterdayStart = startOfDay(subDays(now, 1));
    const yesterdayEnd = endOfDay(subDays(now, 1));
    const tomorrowStart = startOfDay(new Date(now.getTime() + 24 * 60 * 60 * 1000));
    const tomorrowEnd = endOfDay(new Date(now.getTime() + 24 * 60 * 60 * 1000));

    // پرونده‌های جدید (Client)
    const [clientsYesterday, clientsToday] = await Promise.all([
      prisma.client.count({
        where: {
          clinicId: ctx.clinicId,
          createdAt: { gte: yesterdayStart, lte: yesterdayEnd },
        },
      }),
      prisma.client.count({
        where: {
          clinicId: ctx.clinicId,
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
    ]);

    // سرویس‌های ارائه‌شده (ProvidedService) - از طریق client.clinicId
    const [servicesYesterday, servicesToday] = await Promise.all([
      prisma.providedService.count({
        where: {
          client: { clinicId: ctx.clinicId },
          createdAt: { gte: yesterdayStart, lte: yesterdayEnd },
        },
      }),
      prisma.providedService.count({
        where: {
          client: { clinicId: ctx.clinicId },
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
    ]);

    // نوبت‌ها (Appointment) - امروز و فردا
    const [appointmentsToday, appointmentsTomorrow] = await Promise.all([
      prisma.appointment.count({
        where: {
          clinicId: ctx.clinicId,
          date: { gte: todayStart, lte: todayEnd },
        },
      }),
      prisma.appointment.count({
        where: {
          clinicId: ctx.clinicId,
          date: { gte: tomorrowStart, lte: tomorrowEnd },
        },
      }),
    ]);

    // پیام‌های SMS ارسالی (SmsLog) - فیلد زمان ارسال: sentAt
    const [messagesYesterday, messagesToday] = await Promise.all([
      prisma.smsLog.count({
        where: {
          clinicId: ctx.clinicId,
          sentAt: { gte: yesterdayStart, lte: yesterdayEnd },
        },
      }),
      prisma.smsLog.count({
        where: {
          clinicId: ctx.clinicId,
          sentAt: { gte: todayStart, lte: todayEnd },
        },
      }),
    ]);

    return {
      success: true,
      stats: {
        clients: {
          yesterday: clientsYesterday,
          today: clientsToday,
        },
        services: {
          yesterday: servicesYesterday,
          today: servicesToday,
        },
        appointments: {
          today: appointmentsToday,
          tomorrow: appointmentsTomorrow,
        },
        messages: {
          yesterday: messagesYesterday,
          today: messagesToday,
        },
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در دریافت آمار داشبورد.",
    };
  }
}

/**
 * اطلاعات پکیج و پلن فعال کلینیک
 */
export async function getClinicPackageDataAction(): Promise<{
  success: boolean;
  data?: ClinicPackageData;
  error?: string;
}> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      include: {
        activePlan: {
          select: { name: true },
        },
      },
    });

    if (!clinic) {
      return { success: false, error: "کلینیک یافت نشد." };
    }

    const daysRemaining = clinic.planExpiresAt
      ? Math.max(
          0,
          Math.ceil(
            (clinic.planExpiresAt.getTime() - Date.now()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 0;

    // فضای ذخیره‌سازی (فرضی - بعداً از CloudStorage محاسبه می‌شود)
    const storageUsedMB = 450; // TODO: محاسبه واقعی از جدول CloudStorage
    const storageMaxMB = 2048; // 2 GB

    return {
      success: true,
      data: {
        planName: clinic.activePlan?.name || null,
        planExpiresAt: clinic.planExpiresAt,
        daysRemaining,
        smsBalance: clinic.smsBalance,
        storageUsedMB,
        storageMaxMB,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در دریافت اطلاعات پکیج.",
    };
  }
}

/**
 * لیست ماژول‌های فعال/غیرفعال کلینیک
 */
export async function getClinicModulesAction(): Promise<{
  success: boolean;
  modules?: ModuleAccessData[];
  error?: string;
}> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const moduleAccess = await prisma.clinicModuleAccess.findMany({
      where: { clinicId: ctx.clinicId },
      include: {
        module: {
          select: { key: true, title: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const modules: ModuleAccessData[] = moduleAccess.map((access) => {
      const daysRemaining = access.expiresAt
        ? Math.max(
            0,
            Math.ceil(
              (access.expiresAt.getTime() - Date.now()) /
                (1000 * 60 * 60 * 24)
            )
          )
        : null;

      return {
        moduleKey: access.module.key,
        moduleName: access.module.title,
        isEnabled: access.isEnabled,
        expiresAt: access.expiresAt,
        daysRemaining,
      };
    });

    return { success: true, modules };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در دریافت ماژول‌ها.",
    };
  }
}

/**
 * اعلان‌های موجودی کم انبار (کالاهایی که زیر حد مجاز رسیده‌اند)
 */
export async function getLowStockAlertsAction(): Promise<{
  success: boolean;
  alerts?: LowStockAlert[];
  error?: string;
}> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    // کالاهایی که موجودی فعلی کمتر از alertThreshold است
    // جمع موجودی تمام batch‌های یک محصول
    const products = await prisma.clinicProduct.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        name: true,
        alertThreshold: true,
        batches: {
          select: { quantity: true },
        },
      },
    });

    const lowStockAlerts: LowStockAlert[] = products
      .map((product) => {
        const totalQuantity = product.batches.reduce(
          (sum: number, batch: { quantity: number }) => sum + batch.quantity,
          0
        );
        return {
          id: product.id,
          productName: product.name,
          currentQuantity: totalQuantity,
          minStockLevel: product.alertThreshold,
        };
      })
      .filter((alert) => alert.currentQuantity < alert.minStockLevel)
      .slice(0, 5);

    return { success: true, alerts: lowStockAlerts };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در دریافت اعلان‌های موجودی کم.",
    };
  }
}
