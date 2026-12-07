// app/admin-dashboard/(dashboard)/plans/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";
import {
  activatePlanForClinicAfterPayment,
  ensureDefaultPlatformModules,
} from "@/lib/clinic-permissions";

async function requireSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session_token")?.value;
  if (!token) throw new Error("نشست سوپرادمین معتبر نیست.");

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: { include: { systemAdmins: true } } },
  });

  if (
    !session ||
    session.expiresAt < new Date() ||
    !session.user?.systemAdmins?.length
  ) {
    throw new Error("دسترسی سوپرادمین تایید نشد.");
  }
}

export async function getPlansPageDataAction() {
  await requireSuperAdmin();
  await ensureDefaultPlatformModules();

  const [plans, modules, clinics] = await Promise.all([
    prisma.plan.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        modules: { select: { moduleId: true } },
        _count: { select: { clinics: true } },
      },
    }),
    prisma.platformModule.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.clinic.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        activePlanId: true,
        planExpiresAt: true,
        maxStaffOverride: true,
        activePlan: { select: { maxStaff: true } },
        _count: { select: { users: { where: { deletedAt: null } } } },
      },
    }),
  ]);

  return {
    plans: plans.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description || "",
      durationDays: p.durationDays,
      price: p.price,
      maxStaff: p.maxStaff,
      isActive: p.isActive,
      moduleIds: p.modules.map((m) => m.moduleId),
      activeClinicsCount: p._count.clinics,
    })),
    modules: modules.map((m) => ({
      id: m.id,
      key: m.key,
      title: m.title,
      description: m.description || "",
      routePrefix: m.routePrefix || "",
      isActive: m.isActive,
    })),
    clinics: clinics.map((c) => ({
      id: c.id,
      name: c.name,
      activePlanId: c.activePlanId,
      planExpiresAt: c.planExpiresAt ? c.planExpiresAt.toISOString() : null,
      maxStaffOverride: c.maxStaffOverride,
      effectiveMaxStaff:
        typeof c.maxStaffOverride === "number"
          ? c.maxStaffOverride
          : c.activePlan?.maxStaff ?? 5,
      currentStaffCount: c._count.users,
    })),
  };
}

export async function upsertPlanAction(input: {
  id?: string;
  name: string;
  description?: string;
  durationDays: number;
  price: number;
  maxStaff: number;
  isActive: boolean;
  moduleIds: string[];
}) {
  try {
    await requireSuperAdmin();

    const name = input.name.trim();
    const durationDays = Math.max(1, Number(input.durationDays) || 30);
    const price = Math.max(0, Number(input.price) || 0);
    const maxStaff = Math.max(1, Number(input.maxStaff) || 5);

    if (!name) {
      return { success: false, error: "نام پلن الزامی است." };
    }

    const plan = await prisma.$transaction(async (tx) => {
      const saved = input.id
        ? await tx.plan.update({
            where: { id: input.id },
            data: {
              name,
              description: input.description?.trim() || null,
              durationDays,
              price,
              maxStaff,
              isActive: input.isActive,
            },
          })
        : await tx.plan.create({
            data: {
              name,
              description: input.description?.trim() || null,
              durationDays,
              price,
              maxStaff,
              isActive: input.isActive,
            },
          });

      await tx.planModule.deleteMany({ where: { planId: saved.id } });
      if (input.moduleIds.length > 0) {
        await tx.planModule.createMany({
          data: input.moduleIds.map((moduleId) => ({
            planId: saved.id,
            moduleId,
          })),
          skipDuplicates: true,
        });
      }

      return saved;
    });

    revalidatePath("/admin-dashboard/plans");
    revalidatePath("/admin-dashboard/clinics");
    return { success: true, planId: plan.id };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره پلن.",
    };
  }
}

export async function updateClinicStaffLimitAction(input: {
  clinicId: string;
  maxStaffOverride: number | null;
}) {
  try {
    await requireSuperAdmin();

    const nextOverride =
      input.maxStaffOverride === null || input.maxStaffOverride === undefined
        ? null
        : Math.max(0, Number(input.maxStaffOverride));

    await prisma.clinic.update({
      where: { id: input.clinicId },
      data: { maxStaffOverride: nextOverride },
    });

    revalidatePath("/admin-dashboard/plans");
    revalidatePath("/admin-dashboard/clinics");
    revalidatePath(`/admin-dashboard/clinics/${input.clinicId}`);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ذخیره تعداد پرسنل مجاز کلینیک.",
    };
  }
}

export async function createPlatformModuleAction(input: {
  key: string;
  title: string;
  description?: string;
  routePrefix?: string;
}) {
  try {
    await requireSuperAdmin();
    const key = input.key
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
    const title = input.title.trim();
    if (!key || !title) {
      return { success: false, error: "کلید انگلیسی و عنوان ماژول الزامی است." };
    }

    await prisma.platformModule.upsert({
      where: { key },
      update: {
        title,
        description: input.description?.trim() || null,
        routePrefix: input.routePrefix?.trim() || null,
        isActive: true,
      },
      create: {
        key,
        title,
        description: input.description?.trim() || null,
        routePrefix: input.routePrefix?.trim() || null,
        isActive: true,
      },
    });

    revalidatePath("/admin-dashboard/plans");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ثبت ماژول.",
    };
  }
}

export async function confirmClinicPlanPaymentAction(input: {
  clinicId: string;
  planId: string;
  paymentRef?: string;
}) {
  try {
    await requireSuperAdmin();
    const result = await activatePlanForClinicAfterPayment({
      clinicId: input.clinicId,
      planId: input.planId,
      paymentRef: input.paymentRef,
    });

    revalidatePath("/admin-dashboard/plans");
    revalidatePath("/admin-dashboard/clinics");
    revalidatePath(`/admin-dashboard/clinics/${input.clinicId}`);
    return { success: true, ...result };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در فعال‌سازی پلن پس از پرداخت.",
    };
  }
}
