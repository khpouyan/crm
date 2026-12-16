// lib/auth/client-session.ts
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/core/prisma";

export const CLIENT_SESSION_COOKIE_NAME = "client_session_token";
const CLIENT_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // ۳۰ روز (مناسب PWA)

/**
 * ایجاد سشن مستقل برای پرتال مراجعین
 */
export async function createClientSession(userId: string) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + CLIENT_SESSION_DURATION_MS);

  await prisma.session.create({
    data: {
      userId,
      token,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(CLIENT_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });

  return token;
}

/**
 * دریافت اطلاعات کاربر مراجع لاگین‌شده در پرتال /dashboard
 * توجه: فیلدهای محرمانه کلینیک (مثل nickname، notes، tag) هرگز در اینجا انتخاب نمی‌شوند.
 */
export async function getCurrentClientUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CLIENT_SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        select: {
          id: true,
          phone: true,
          fullName: true,
          nationalId: true,
          gender: true,
          birthDate: true,
          province: true,
          city: true,
          address: true,
          socialProfiles: true,
          refundCardNumber: true,
          refundIban: true,
          refundBankName: true,
          medicalProfile: true,
          createdAt: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    cookieStore.delete(CLIENT_SESSION_COOKIE_NAME);
    return null;
  }

  return session.user;
}

/**
 * خروج از پرتال مراجعین (بدون تاثیر روی سشن پنل کلینیک یا ادمین)
 */
export async function destroyClientSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CLIENT_SESSION_COOKIE_NAME)?.value;

  if (token) {
    await prisma.session.deleteMany({
      where: { token },
    });
  }

  cookieStore.delete(CLIENT_SESSION_COOKIE_NAME);
}
