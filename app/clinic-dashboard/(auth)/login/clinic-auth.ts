// app/clinic-dashboard/(auth)/login/clinic-auth.ts
"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { sendOTPWithKavenegar } from "@/lib/integrations/kavenegar/kavenegar";
import {
  normalizeIranPhone,
  isValidIranPhone,
} from "@/lib/localization/iranian-mobile";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  SESSION_COOKIE_NAME,
  createSession,
  destroySession,
  getCurrentUser,
  type AvailableClinicMembership,
} from "@/lib/auth/session";

const OTP_EXPIRY_MINUTES = 2;
const MAX_OTP_ATTEMPTS = 5;
const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

async function dispatchOtpCode(phone: string) {
  const activeOtp = await prisma.otpVerification.findFirst({
    where: {
      phone,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (activeOtp) {
    const remainingSeconds = Math.ceil(
      (activeOtp.expiresAt.getTime() - Date.now()) / 1000
    );
    if (remainingSeconds > 0) {
      return {
        success: false as const,
        error: `کد تأیید قبلی هنوز معتبر است. لطفاً ${remainingSeconds} ثانیه صبر کنید.`,
      };
    }
  }

  const code = crypto.randomInt(100000, 999999).toString();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.otpVerification.deleteMany({
    where: { phone },
  });

  await prisma.otpVerification.create({
    data: {
      phone,
      code,
      expiresAt,
    },
  });

  await sendOTPWithKavenegar({
    receptor: phone,
    token: code,
  });

  return { success: true as const };
}

async function inspectClinicMembership(phone: string) {
  const user = await prisma.user.findUnique({
    where: { phone },
    include: {
      clinicUsers: {
        where: {
          deletedAt: null,
        },
        orderBy: { createdAt: "asc" },
        include: {
          clinic: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!user || user.clinicUsers.length === 0) {
    return { status: "NOT_REGISTERED" as const, user };
  }

  const activeMemberships = user.clinicUsers.filter(
    (cu) => cu.isActive && cu.canLogin
  );

  if (activeMemberships.length === 0) {
    return {
      status: "DISABLED" as const,
      error:
        "دسترسی ورود شما به پنل کلینیک غیرفعال شده است. با مدیر کلینیک تماس بگیرید.",
    };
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
    status: "ELIGIBLE" as const,
    user,
    defaultClinicUserId: activeMemberships[0].id,
    availableClinics,
  };
}

export async function loginWithPasswordAction(
  rawPhone: string,
  password: string
) {
  try {
    const phone = normalizeIranPhone(rawPhone);

    if (!isValidIranPhone(phone)) {
      return { success: false, error: "شماره موبایل وارد شده معتبر نیست." };
    }

    if (!password) {
      return { success: false, error: "لطفاً رمز عبور را وارد کنید." };
    }

    const membership = await inspectClinicMembership(phone);
    if (membership.status === "NOT_REGISTERED") {
      return {
        success: false,
        error:
          "حساب کلینیکی با این شماره یافت نشد. می‌توانید از گزینه «ثبت‌نام مرکز جدید» استفاده کنید.",
      };
    }
    if (membership.status === "DISABLED") {
      return { success: false, error: membership.error };
    }

    const { user, defaultClinicUserId, availableClinics } = membership;

    if (!user.password) {
      return {
        success: false,
        error:
          "برای این حساب رمز عبور تنظیم نشده است. لطفاً با رمز یک‌بار مصرف وارد شوید.",
      };
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return { success: false, error: "شماره موبایل یا رمز عبور اشتباه است." };
    }

    await createSession(user.id, defaultClinicUserId);
    return {
      success: true,
      requiresClinicSelection: availableClinics.length > 1,
      availableClinics,
    };
  } catch (error) {
    console.error("Login error:", error);
    return { success: false, error: "خطایی در فرآیند ورود رخ داد." };
  }
}

export async function sendOtpAction(rawPhone: string) {
  try {
    const phone = normalizeIranPhone(rawPhone);

    if (!isValidIranPhone(phone)) {
      return {
        success: false,
        error: "لطفاً یک شماره موبایل معتبر وارد کنید (مثال: 09123456789).",
      };
    }

    const membership = await inspectClinicMembership(phone);
    if (membership.status === "DISABLED") {
      return { success: false, error: membership.error };
    }

    const otpRes = await dispatchOtpCode(phone);
    if (!otpRes.success) {
      return { success: false, error: otpRes.error };
    }

    if (membership.status === "NOT_REGISTERED") {
      return {
        success: true,
        redirectToRegister: true,
      };
    }

    return {
      success: true,
      redirectToRegister: false,
    };
  } catch (error) {
    console.error("Send OTP error:", error);
    return {
      success: false,
      error: "ارسال پیامک با خطا مواجه شد. لطفاً دقایقی دیگر تلاش کنید.",
    };
  }
}

export async function verifyOtpAction(rawPhone: string, code: string) {
  try {
    const phone = normalizeIranPhone(rawPhone);
    const normalizedCode = normalizePersianDigits(code).trim();

    if (!isValidIranPhone(phone) || normalizedCode.length !== 6) {
      return { success: false, error: "اطلاعات وارد شده معتبر نیست." };
    }

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return {
        success: false,
        error: "کد تأیید منقضی شده یا وجود ندارد. مجدداً درخواست دهید.",
      };
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.otpVerification.delete({ where: { id: otpRecord.id } });
      return {
        success: false,
        error:
          "تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.",
      };
    }

    if (otpRecord.code !== normalizedCode) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      return { success: false, error: "کد وارد شده صحیح نمی‌باشد." };
    }

    await prisma.otpVerification.delete({
      where: { id: otpRecord.id },
    });

    const membership = await inspectClinicMembership(phone);
    if (membership.status === "NOT_REGISTERED") {
      return {
        success: false,
        redirectToRegister: true,
        error: "حسابی با این شماره وجود ندارد. لطفاً ثبت‌نام را تکمیل کنید.",
      };
    }
    if (membership.status === "DISABLED") {
      return { success: false, error: membership.error };
    }

    const { user, defaultClinicUserId, availableClinics } = membership;
    const needsPassword = !user.password;

    await createSession(user.id, defaultClinicUserId);

    return {
      success: true,
      needsPassword,
      requiresClinicSelection: availableClinics.length > 1,
      availableClinics,
    };
  } catch (error) {
    console.error("Verify OTP error:", error);
    return { success: false, error: "خطا در بررسی کد تأیید." };
  }
}

/**
 * گام ۱ بازیابی رمز عبور کاربر کلینیک: ارسال کد تایید به شماره ثبت‌شده
 */
export async function sendPasswordResetOtpAction(rawPhone: string) {
  try {
    const phone = normalizeIranPhone(rawPhone);

    if (!isValidIranPhone(phone)) {
      return {
        success: false,
        error: "لطفاً یک شماره موبایل معتبر وارد کنید (مثال: 09123456789).",
      };
    }

    const membership = await inspectClinicMembership(phone);
    if (membership.status === "NOT_REGISTERED") {
      return {
        success: false,
        error: "حساب کلینیکی با این شماره موبایل یافت نشد.",
      };
    }
    if (membership.status === "DISABLED") {
      return { success: false, error: membership.error };
    }

    const otpRes = await dispatchOtpCode(phone);
    if (!otpRes.success) {
      return { success: false, error: otpRes.error };
    }

    return { success: true };
  } catch (error) {
    console.error("Send password reset OTP error:", error);
    return {
      success: false,
      error: "ارسال پیامک بازیابی با خطا مواجه شد. لطفاً دقایقی دیگر تلاش کنید.",
    };
  }
}

/**
 * گام ۲ بازیابی رمز عبور: بررسی صحت کد تایید (بدون حذف آن تا ثبت نهایی رمز)
 */
export async function verifyPasswordResetOtpAction(
  rawPhone: string,
  code: string
) {
  try {
    const phone = normalizeIranPhone(rawPhone);
    const normalizedCode = normalizePersianDigits(code).trim();

    if (!isValidIranPhone(phone) || normalizedCode.length !== 6) {
      return { success: false, error: "کد تأیید ۶ رقمی را به درستی وارد کنید." };
    }

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return {
        success: false,
        error: "کد تأیید منقضی شده یا وجود ندارد. مجدداً درخواست دهید.",
      };
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.otpVerification.delete({ where: { id: otpRecord.id } });
      return {
        success: false,
        error:
          "تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.",
      };
    }

    if (otpRecord.code !== normalizedCode) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      return { success: false, error: "کد وارد شده صحیح نمی‌باشد." };
    }

    return { success: true };
  } catch (error) {
    console.error("Verify password reset OTP error:", error);
    return { success: false, error: "خطا در بررسی کد تأیید." };
  }
}

/**
 * گام ۳ بازیابی رمز عبور: اعتبارسنجی مجدد کد، ذخیره رمز جدید (bcryptjs) و ورود کاربر
 */
export async function resetPasswordWithOtpAction(input: {
  phone: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}) {
  try {
    const phone = normalizeIranPhone(input.phone || "");
    const normalizedCode = normalizePersianDigits(input.code || "").trim();
    const { newPassword, confirmPassword } = input;

    if (!isValidIranPhone(phone) || normalizedCode.length !== 6) {
      return { success: false, error: "اطلاعات تأیید معتبر نیست." };
    }

    if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
      return {
        success: false,
        error:
          "رمز عبور باید حداقل ۸ کاراکتر و شامل حروف بزرگ انگلیسی، حروف کوچک انگلیسی، عدد و حداقل یک کاراکتر خاص (مثل @#$!) باشد.",
      };
    }

    if (newPassword !== confirmPassword) {
      return { success: false, error: "رمز عبور و تکرار آن یکسان نیستند." };
    }

    const membership = await inspectClinicMembership(phone);
    if (membership.status === "NOT_REGISTERED") {
      return {
        success: false,
        error: "حساب کلینیکی با این شماره موبایل یافت نشد.",
      };
    }
    if (membership.status === "DISABLED") {
      return { success: false, error: membership.error };
    }

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return {
        success: false,
        error: "کد تأیید منقضی شده است. لطفاً مجدداً کد دریافت کنید.",
      };
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.otpVerification.delete({ where: { id: otpRecord.id } });
      return {
        success: false,
        error: "تعداد تلاش‌های ناموفق بیش از حد مجاز بود. کد جدید دریافت کنید.",
      };
    }

    if (otpRecord.code !== normalizedCode) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      return { success: false, error: "کد تأیید صحیح نمی‌باشد." };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    const { user, defaultClinicUserId, availableClinics } = membership;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
      await tx.otpVerification.deleteMany({
        where: { phone },
      });
    });

    await createSession(user.id, defaultClinicUserId);

    return {
      success: true,
      requiresClinicSelection: availableClinics.length > 1,
      availableClinics,
    };
  } catch (error) {
    console.error("Reset password with OTP error:", error);
    return { success: false, error: "خطا در ذخیره رمز عبور جدید." };
  }
}

export async function sendRegistrationOtpAction(input: {
  fullName: string;
  clinicName: string;
  phone: string;
}) {
  try {
    const fullName = input.fullName?.trim();
    const clinicName = input.clinicName?.trim();
    const phone = normalizeIranPhone(input.phone || "");

    if (!fullName || fullName.length < 2) {
      return {
        success: false,
        error: "لطفاً نام و نام خانوادگی خود را وارد کنید.",
      };
    }

    if (!clinicName || clinicName.length < 2) {
      return {
        success: false,
        error: "لطفاً نام کلینیک یا مرکز را وارد کنید.",
      };
    }

    if (!isValidIranPhone(phone)) {
      return {
        success: false,
        error: "لطفاً یک شماره موبایل معتبر وارد کنید (مثال: 09123456789).",
      };
    }

    const membership = await inspectClinicMembership(phone);
    if (membership.status !== "NOT_REGISTERED") {
      return {
        success: false,
        alreadyExists: true,
        error:
          "این شماره موبایل قبلاً در سیستم ثبت شده است. لطفاً از صفحه ورود وارد شوید.",
      };
    }

    const otpRes = await dispatchOtpCode(phone);
    if (!otpRes.success) {
      return { success: false, error: otpRes.error };
    }

    return { success: true };
  } catch (error) {
    console.error("Send Registration OTP error:", error);
    return {
      success: false,
      error: "خطا در ارسال کد تأیید. لطفاً مجدداً تلاش کنید.",
    };
  }
}

export async function completeClinicRegistrationAction(input: {
  fullName: string;
  clinicName: string;
  phone: string;
  code: string;
}) {
  try {
    const fullName = input.fullName?.trim();
    const clinicName = input.clinicName?.trim();
    const phone = normalizeIranPhone(input.phone || "");
    const normalizedCode = normalizePersianDigits(input.code || "").trim();

    if (!fullName || !clinicName || !isValidIranPhone(phone)) {
      return { success: false, error: "اطلاعات ثبت‌نام کامل نیست." };
    }

    if (normalizedCode.length !== 6) {
      return { success: false, error: "کد تأیید باید ۶ رقم باشد." };
    }

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return {
        success: false,
        error: "کد تأیید منقضی شده یا وجود ندارد. مجدداً درخواست دهید.",
      };
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.otpVerification.delete({ where: { id: otpRecord.id } });
      return {
        success: false,
        error: "تعداد تلاش‌های ناموفق بیش از حد مجاز بود. کد جدید دریافت کنید.",
      };
    }

    if (otpRecord.code !== normalizedCode) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      return { success: false, error: "کد وارد شده صحیح نمی‌باشد." };
    }

    const membership = await inspectClinicMembership(phone);
    if (membership.status !== "NOT_REGISTERED") {
      return {
        success: false,
        error: "این شماره موبایل قبلاً در یک مرکز ثبت شده است.",
      };
    }

    let subdomain = `clinic-${crypto.randomBytes(3).toString("hex")}`;
    const existingSub = await prisma.clinic.findUnique({
      where: { subdomain },
    });
    if (existingSub) {
      subdomain = `clinic-${Date.now().toString(36)}`;
    }

    const { userId: createdUserId, clinicUserId } = await prisma.$transaction(
      async (tx) => {
        await tx.otpVerification.delete({
          where: { id: otpRecord.id },
        });

        const user = await tx.user.upsert({
          where: { phone },
          update: {
            fullName,
          },
          create: {
            phone,
            fullName,
          },
        });

        const clinicId = `clinic_${crypto.randomBytes(4).toString("hex")}`;
        const clinic = await tx.clinic.create({
          data: {
            id: clinicId,
            name: clinicName,
            subdomain,
            smsBalance: 50,
            smsSetting: {
              create: {},
            },
          },
        });

        const ownerRole = await tx.clinicRole.create({
          data: {
            clinicId: clinic.id,
            name: "مدیر کلینیک",
            permissions: [],
          },
        });

        const ownerMembership = await tx.clinicUser.create({
          data: {
            userId: user.id,
            clinicId: clinic.id,
            roleId: ownerRole.id,
            jobTitle: "مدیر و مؤسس مرکز",
            isOwner: true,
            isActive: true,
            canLogin: true,
            canBeTherapist: false,
            canBeAssistant: false,
            canBeReferrer: true,
            hasAllServicesAccess: true,
          },
        });

        return { userId: user.id, clinicUserId: ownerMembership.id };
      }
    );

    await createSession(createdUserId, clinicUserId);

    return { success: true };
  } catch (error) {
    console.error("Complete registration error:", error);
    return {
      success: false,
      error: "خطایی در ثبت‌نام مرکز رخ داد. لطفاً مجدداً تلاش کنید.",
    };
  }
}

export async function setInitialPasswordAction(
  newPassword: string,
  confirmPassword: string
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        error: "نشست شما منقضی شده است. لطفاً مجدداً وارد شوید.",
      };
    }

    if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
      return {
        success: false,
        error:
          "رمز عبور باید حداقل ۸ کاراکتر و شامل حروف بزرگ انگلیسی، حروف کوچک انگلیسی، عدد و حداقل یک کاراکتر خاص (مثل @#$!) باشد.",
      };
    }

    if (newPassword !== confirmPassword) {
      return { success: false, error: "رمز عبور و تکرار آن یکسان نیستند." };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    return { success: true };
  } catch (error) {
    console.error("Set password error:", error);
    return { success: false, error: "خطا در ذخیره رمز عبور." };
  }
}

/**
 * تعویض کلینیک فعال در نشست جاری (چندشعبه / چندنقشی)
 */
export async function switchActiveClinicAction(targetClinicUserId: string) {
  try {
    if (!targetClinicUserId) {
      return { success: false, error: "کلینیک مقصد مشخص نشده است." };
    }

    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!token) {
      return { success: false, error: "نشست کاربری معتبر نیست." };
    }

    const session = await prisma.session.findUnique({
      where: { token },
      select: { id: true, userId: true, expiresAt: true },
    });

    if (!session || session.expiresAt <= new Date()) {
      return { success: false, error: "نشست کاربری منقضی شده است." };
    }

    const targetMembership = await prisma.clinicUser.findFirst({
      where: {
        id: targetClinicUserId,
        userId: session.userId,
        isActive: true,
        canLogin: true,
        deletedAt: null,
      },
      select: { id: true, clinicId: true },
    });

    if (!targetMembership) {
      return {
        success: false,
        error: "مجوز دسترسی به این کلینیک را ندارید.",
      };
    }

    await prisma.session.update({
      where: { id: session.id },
      data: {
        activeClinicUserId: targetMembership.id,
        lastSwitchedAt: new Date(),
      },
    });

    revalidatePath("/clinic-dashboard", "layout");
    return { success: true };
  } catch (error) {
    console.error("Switch active clinic error:", error);
    return { success: false, error: "خطا در تغییر کلینیک فعال." };
  }
}

export async function logoutAction() {
  await destroySession();
  redirect("/clinic-dashboard/login");
}
