// lib/clinic-permissions.ts
import { prisma } from "@/lib/core/prisma";

export const CORE_CLINIC_MODULES = [
  {
    key: "sms_panel",
    title: "پنل پیامک و اطلاع‌رسانی",
    description: "ارسال پیامک نوبت، یادآوری، کمپین و گزارش پیامک‌ها",
    routePrefix: "/clinic-dashboard/sms",
  },
  {
    key: "data_export",
    title: "خروجی اکسل و JSON",
    description: "دریافت خروجی اطلاعات کلینیک و مراجعین",
    routePrefix: "/clinic-dashboard/export",
  },
  {
    key: "commission",
    title: "کمیسیون و پرکیس",
    description: "محاسبه سهم پزشک، دستیار و معرف",
    routePrefix: "/clinic-dashboard/accounting",
  },
  {
    key: "ai_assistant",
    title: "دستیار هوش مصنوعی",
    description: "دستیار هوشمند و پاسخ‌گویی خودکار",
    routePrefix: "/clinic-dashboard/ai",
  },
  {
    key: "voice_entry",
    title: "ورود صوتی اطلاعات",
    description: "ثبت صوتی پرونده، نوبت و گزارش‌ها",
    routePrefix: "/clinic-dashboard/voice",
  },
] as const;

export async function ensureDefaultPlatformModules() {
  for (let i = 0; i < CORE_CLINIC_MODULES.length; i++) {
    const item = CORE_CLINIC_MODULES[i];
    await prisma.platformModule.upsert({
      where: { key: item.key },
      update: {
        title: item.title,
        description: item.description,
        routePrefix: item.routePrefix,
        sortOrder: i + 1,
      },
      create: {
        key: item.key,
        title: item.title,
        description: item.description,
        routePrefix: item.routePrefix,
        isActive: true,
        sortOrder: i + 1,
      },
    });
  }
}

export async function getClinicEnabledModuleKeys(
  clinicId: string
): Promise<string[]> {
  const now = new Date();
  const accesses = await prisma.clinicModuleAccess.findMany({
    where: {
      clinicId,
      isEnabled: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      module: { isActive: true },
    },
    include: {
      module: { select: { key: true } },
    },
  });

  return accesses.map((a) => a.module.key);
}

export async function hasClinicModuleAccess(
  clinicId: string,
  moduleKey: string
): Promise<boolean> {
  const now = new Date();
  const access = await prisma.clinicModuleAccess.findFirst({
    where: {
      clinicId,
      isEnabled: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      module: {
        key: moduleKey,
        isActive: true,
      },
    },
    select: { id: true },
  });

  return Boolean(access);
}

export async function assertClinicModuleAccess(
  clinicId: string,
  moduleKey: string
): Promise<void> {
  const allowed = await hasClinicModuleAccess(clinicId, moduleKey);
  if (!allowed) {
    throw new Error("این کلینیک به این بخش/ماژول دسترسی ندارد.");
  }
}

/**
 * سقف پرسنل مجاز یک کلینیک خاص را برمی‌گرداند:
 * اگر maxStaffOverride برای خود کلینیک ثبت شده باشد همان ملاک است، وگرنه maxStaff پلن فعال کلینیک.
 */
export async function getClinicStaffLimit(clinicId: string): Promise<{
  maxStaff: number;
  currentStaffCount: number;
  remainingSlots: number;
  isOverridden: boolean;
}> {
  const clinic = await prisma.clinic.findUnique({
    where: { id: clinicId },
    select: {
      maxStaffOverride: true,
      activePlan: { select: { maxStaff: true } },
      _count: {
        select: {
          users: {
            where: { deletedAt: null },
          },
        },
      },
    },
  });

  if (!clinic) {
    throw new Error("کلینیک یافت نشد.");
  }

  const isOverridden =
    typeof clinic.maxStaffOverride === "number" && clinic.maxStaffOverride >= 0;
  const maxStaff = isOverridden
    ? Number(clinic.maxStaffOverride)
    : clinic.activePlan?.maxStaff ?? 5;
  const currentStaffCount = clinic._count.users;
  const remainingSlots = Math.max(0, maxStaff - currentStaffCount);

  return {
    maxStaff,
    currentStaffCount,
    remainingSlots,
    isOverridden,
  };
}

export async function assertCanAddClinicStaff(
  clinicId: string,
  additionalCount = 1
): Promise<void> {
  const info = await getClinicStaffLimit(clinicId);
  if (info.currentStaffCount + Math.max(1, additionalCount) > info.maxStaff) {
    throw new Error(
      `ظرفیت پرسنل این کلینیک تکمیل است (حداکثر مجاز: ${info.maxStaff} نفر).`
    );
  }
}

/**
 * پس از تایید/پرداخت پلن توسط کلینیک، تاریخ انقضا و دسترسی ماژول‌های پلن را برای کلینیک باز می‌کند.
 */
export async function activatePlanForClinicAfterPayment(params: {
  clinicId: string;
  planId: string;
  paidAmount?: number;
  paymentRef?: string;
}) {
  const plan = await prisma.plan.findUnique({
    where: { id: params.planId },
    include: {
      modules: {
        include: { module: true },
      },
    },
  });

  if (!plan || !plan.isActive) {
    throw new Error("پلن انتخاب‌شده معتبر یا فعال نیست.");
  }

  const now = new Date();
  const clinic = await prisma.clinic.findUnique({
    where: { id: params.clinicId },
    select: { planExpiresAt: true },
  });

  const baseDate =
    clinic?.planExpiresAt && clinic.planExpiresAt.getTime() > now.getTime()
      ? clinic.planExpiresAt
      : now;

  const nextExpiresAt = new Date(
    baseDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000
  );

  const planModuleIds = plan.modules
    .filter((pm) => pm.module.isActive)
    .map((pm) => pm.moduleId);

  await prisma.$transaction(async (tx) => {
    await tx.clinic.update({
      where: { id: params.clinicId },
      data: {
        activePlanId: plan.id,
        planExpiresAt: nextExpiresAt,
      },
    });

    await tx.clinicSubscription.create({
      data: {
        clinicId: params.clinicId,
        planId: plan.id,
        startDate: now,
        endDate: nextExpiresAt,
        paidAmount: params.paidAmount ?? plan.price,
        paymentRef: params.paymentRef || null,
        status: "PAID",
      },
    });

    await tx.clinicModuleAccess.updateMany({
      where: {
        clinicId: params.clinicId,
        source: "PLAN",
      },
      data: { isEnabled: false },
    });

    for (const moduleId of planModuleIds) {
      await tx.clinicModuleAccess.upsert({
        where: {
          clinicId_moduleId: {
            clinicId: params.clinicId,
            moduleId,
          },
        },
        update: {
          isEnabled: true,
          source: "PLAN",
          expiresAt: nextExpiresAt,
        },
        create: {
          clinicId: params.clinicId,
          moduleId,
          isEnabled: true,
          source: "PLAN",
          expiresAt: nextExpiresAt,
        },
      });
    }
  });

  return { expiresAt: nextExpiresAt, unlockedModuleCount: planModuleIds.length };
}
