"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import {
  createClientSession,
  destroyClientSession,
} from "@/lib/auth/client-session";
import {
  isValidIranPhone,
  normalizeIranPhone,
} from "@/lib/localization/iranian-mobile";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { sendOTPWithKavenegar } from "@/lib/integrations/kavenegar/kavenegar";

const OTP_TTL_MS = 2 * 60 * 1000; // ۲ دقیقه
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // ۶۰ ثانیه
const OTP_MAX_ATTEMPTS = 5;

function isOtpSandboxEnabled(): boolean {
  return (
    process.env.OTP_SANDBOX_MODE === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

export async function requestClientOtpAction(rawPhone: string): Promise<{
  success: boolean;
  error?: string;
  sandboxCode?: string;
  cooldownSeconds?: number;
}> {
  try {
    const normalizedPhone = normalizeIranPhone(rawPhone);
    if (!isValidIranPhone(normalizedPhone)) {
      return {
        success: false,
        error: "شماره موبایل واردشده معتبر نیست. (مثال: ۰۹۱۲۳۴۵۶۷۸۹)",
      };
    }

    // بررسی محدودیت ارسال مجدد (Rate limit)
    const latestOtp = await prisma.otpVerification.findFirst({
      where: { phone: normalizedPhone },
      orderBy: { createdAt: "desc" },
    });

    if (latestOtp) {
      const elapsed = Date.now() - latestOtp.createdAt.getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const remaining = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return {
          success: false,
          error: `لطفاً ${remaining} ثانیه دیگر برای ارسال مجدد کد صبر کنید.`,
          cooldownSeconds: remaining,
        };
      }
    }

    const code = String(crypto.randomInt(10000, 99999));
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await prisma.otpVerification.deleteMany({
      where: { phone: normalizedPhone },
    });

    await prisma.otpVerification.create({
      data: {
        phone: normalizedPhone,
        code,
        expiresAt,
      },
    });

    if (isOtpSandboxEnabled()) {
      console.info(`[CLIENT PORTAL OTP SANDBOX] Phone: ${normalizedPhone} | Code: ${code}`);
      return {
        success: true,
        sandboxCode: code,
        cooldownSeconds: 60,
      };
    }

    await sendOTPWithKavenegar({
      receptor: normalizedPhone,
      token: code,
    });

    return {
      success: true,
      cooldownSeconds: 60,
    };
  } catch (err) {
    console.error("requestClientOtpAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ارسال کد تایید. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function verifyClientOtpAction(params: {
  phone: string;
  code: string;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const normalizedPhone = normalizeIranPhone(params.phone);
    const cleanCode = normalizePersianDigits(params.code ?? "").replace(/\D/g, "");

    if (!isValidIranPhone(normalizedPhone)) {
      return { success: false, error: "شماره موبایل معتبر نیست." };
    }

    if (cleanCode.length !== 5) {
      return { success: false, error: "کد تایید باید ۵ رقم باشد." };
    }

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone: normalizedPhone,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return {
        success: false,
        error: "کد تایید منقضی شده یا یافت نشد. لطفاً کد جدید دریافت کنید.",
      };
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.otpVerification.delete({ where: { id: otpRecord.id } }).catch(() => {});
      return {
        success: false,
        error: "تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.",
      };
    }

    if (otpRecord.code !== cleanCode) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      return { success: false, error: "کد تایید واردشده نادرست است." };
    }

    // پاک‌سازی OTP مصرف‌شده
    await prisma.otpVerification.deleteMany({
      where: { phone: normalizedPhone },
    });

    // یافتن یا ایجاد کاربر سراسری بر اساس شماره موبایل
    let user = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
      select: { id: true },
    });

    if (!user) {
      user = await prisma.user.create({
        data: { phone: normalizedPhone },
        select: { id: true },
      });
    }

    await createClientSession(user.id);

    return { success: true };
  } catch (err) {
    console.error("verifyClientOtpAction error:", err);
    return {
      success: false,
      error: "خطا در تایید کد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function logoutClientAction() {
  await destroyClientSession();
  redirect("/dashboard/login");
}
