// lib/auth/session.ts
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/core/prisma";

export const SESSION_COOKIE_NAME = "clinic_session_token";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // ۷ روز به میلی‌ثانیه

export interface AvailableClinicMembership {
  clinicUserId: string;
  clinicId: string;
  clinicName: string;
  isOwner: boolean;
  jobTitle: string;
}

/**
 * ایجاد سشن جدید در دیتابیس و ست کردن کوکی ۷ روزه با ثبت کلینیک فعال اولیه
 */
export async function createSession(
  userId: string,
  preferredClinicUserId?: string
) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  const activeMemberships = await prisma.clinicUser.findMany({
    where: {
      userId,
      isActive: true,
      canLogin: true,
      deletedAt: null,
    },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  const chosenMembership = preferredClinicUserId
    ? activeMemberships.find((m) => m.id === preferredClinicUserId) ||
      activeMemberships[0]
    : activeMemberships[0];

  await prisma.session.create({
    data: {
      userId,
      token,
      expiresAt,
      activeClinicUserId: chosenMembership?.id ?? null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });

  return token;
}

/**
 * دریافت اطلاعات کاربر لاگین‌شده از روی کوکی و دیتابیس
 */
export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: {
          clinicUsers: {
            where: { deletedAt: null }, // نادیده گرفتن سوابق حذف نرم‌شده
            orderBy: { createdAt: "asc" },
            include: {
              clinic: true,
              role: true,
              assignedServices: {
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  // بررسی انقضای سشن ۷ روزه
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    cookieStore.delete(SESSION_COOKIE_NAME);
    return null;
  }

  return session.user;
}

/**
 * حذف سشن از دیتابیس و پاک کردن کوکی (خروج از حساب)
 */
export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await prisma.session.deleteMany({
      where: { token },
    });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * دریافت کلینیک فعال کاربر لاگین‌شده بر اساس Session.activeClinicUserId
 * به همراه لیست تمام کلینیک‌های مجاز کاربر برای سوییچ بین شعبه‌ها
 */
export async function getCurrentClinicContext() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: {
          clinicUsers: {
            where: {
              isActive: true,
              canLogin: true,
              deletedAt: null,
            },
            orderBy: { createdAt: "asc" },
            include: {
              clinic: true,
              role: true,
              assignedServices: {
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    cookieStore.delete(SESSION_COOKIE_NAME);
    return null;
  }

  const activeMemberships = session.user.clinicUsers;
  if (activeMemberships.length === 0) {
    return null;
  }

  let activeMembership = session.activeClinicUserId
    ? activeMemberships.find((cu) => cu.id === session.activeClinicUserId)
    : undefined;

  if (!activeMembership) {
    activeMembership = activeMemberships[0];
    // همگام‌سازی خودکار سشن در دیتابیس (مثلاً وقتی عضویت قبلی غیرفعال شده باشد)
    await prisma.session
      .update({
        where: { id: session.id },
        data: {
          activeClinicUserId: activeMembership.id,
          lastSwitchedAt: new Date(),
        },
      })
      .catch(() => {});
  }

  const availableClinics: AvailableClinicMembership[] = activeMemberships.map(
    (cu) => ({
      clinicUserId: cu.id,
      clinicId: cu.clinicId,
      clinicName: cu.clinic.name,
      isOwner: cu.isOwner,
      jobTitle: cu.isOwner ? "مدیر کلینیک" : cu.jobTitle,
    })
  );

  return {
    userId: session.user.id,
    fullName: session.user.fullName,
    phone: session.user.phone,
    clinicId: activeMembership.clinicId,
    clinicUserId: activeMembership.id,
    clinic: activeMembership.clinic,
    role: activeMembership.role,
    clinicUser: activeMembership,
    availableClinics,
  };
}
