"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { sendWebPushToUser } from "@/lib/integrations/web-push";

export async function markNotificationReadAction(
  notificationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentClientUser();
    if (!user) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.clientNotification.updateMany({
      where: {
        id: notificationId,
        userId: user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/inbox");
    return { success: true };
  } catch (err) {
    console.error("markNotificationReadAction error:", err);
    return { success: false, error: "خطا در به‌روزرسانی وضعیت پیام." };
  }
}

export async function markAllNotificationsReadAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.clientNotification.updateMany({
      where: {
        userId: user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/inbox");
    return { success: true };
  } catch (err) {
    console.error("markAllNotificationsReadAction error:", err);
    return { success: false, error: "خطا در خواندن همه پیام‌ها." };
  }
}

export async function savePushSubscriptionAction(params: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentClientUser();
    if (!user) return { success: false, error: "نشست کاربری معتبر نیست." };

    if (!params.endpoint || !params.p256dh || !params.auth) {
      return { success: false, error: "اطلاعات اشتراک پوش ناقص است." };
    }

    await prisma.clientPushSubscription.upsert({
      where: { endpoint: params.endpoint },
      create: {
        userId: user.id,
        endpoint: params.endpoint,
        p256dh: params.p256dh,
        auth: params.auth,
        userAgent: params.userAgent?.slice(0, 255) || null,
      },
      update: {
        userId: user.id,
        p256dh: params.p256dh,
        auth: params.auth,
        userAgent: params.userAgent?.slice(0, 255) || null,
      },
    });

    revalidatePath("/dashboard/inbox");
    return { success: true };
  } catch (err) {
    console.error("savePushSubscriptionAction error:", err);
    return { success: false, error: "خطا در ذخیره اشتراک اعلان." };
  }
}

export async function removePushSubscriptionAction(
  endpoint: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentClientUser();
    if (!user) return { success: false, error: "نشست کاربری معتبر نیست." };

    await prisma.clientPushSubscription.deleteMany({
      where: {
        userId: user.id,
        endpoint,
      },
    });

    revalidatePath("/dashboard/inbox");
    return { success: true };
  } catch (err) {
    console.error("removePushSubscriptionAction error:", err);
    return { success: false, error: "خطا در غیرفعال‌سازی اعلان." };
  }
}

export async function sendTestPushNotificationAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentClientUser();
    if (!user) return { success: false, error: "نشست کاربری معتبر نیست." };

    const res = await sendWebPushToUser(user.id, {
      title: "اعلان آزمایشی کلینیتو",
      body: "پوش نوتیفیکیشن با موفقیت روی دستگاه شما فعال شده است.",
      url: "/dashboard/inbox",
    });

    if (!res.configured) {
      return {
        success: false,
        error:
          "کلیدهای VAPID در فایل .env تنظیم نشده‌اند (NEXT_PUBLIC_VAPID_PUBLIC_KEY و VAPID_PRIVATE_KEY).",
      };
    }

    if (res.sent === 0) {
      return {
        success: false,
        error: "هیچ دستگاه فعالی برای ارسال اعلان یافت نشد. ابتدا اعلان را فعال کنید.",
      };
    }

    return { success: true };
  } catch (err) {
    console.error("sendTestPushNotificationAction error:", err);
    return { success: false, error: "خطا در ارسال اعلان آزمایشی." };
  }
}
