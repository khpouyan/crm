// app/admin-dashboard/(auth)/login/admin-auth.ts
"use server";

import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";
import { normalizeIranPhone } from "@/lib/localization/iranian-mobile";

const ADMIN_SESSION_COOKIE_NAME = "admin_session_token";
const ADMIN_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // ۷ روز

export async function loginSuperAdminAction(
  rawPhone: string,
  passwordPlain: string
) {
  const phone = normalizeIranPhone(rawPhone);

  if (!phone || !passwordPlain) {
    return { success: false, error: "شماره موبایل و رمز عبور الزامی است." };
  }

  const user = await prisma.user.findUnique({
    where: { phone },
    include: {
      systemAdmins: true,
    },
  });

  if (!user || !user.password) {
    return { success: false, error: "اطلاعات ورود نامعتبر است." };
  }

  if (!user.systemAdmins || user.systemAdmins.length === 0) {
    return {
      success: false,
      error: "دسترسی غیرمجاز: حساب کاربری شما سوپرادمین نیست.",
    };
  }

  const isPasswordValid = await bcrypt.compare(passwordPlain, user.password);

  if (!isPasswordValid) {
    return { success: false, error: "شماره موبایل یا رمز عبور اشتباه است." };
  }

  const sessionToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_DURATION_MS);

  await prisma.session.create({
    data: {
      userId: user.id,
      token: sessionToken,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });

  return { success: true };
}
