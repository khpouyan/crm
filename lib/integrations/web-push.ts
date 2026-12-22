import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/core/prisma";

let vapidConfigured = false;
const WEB_PUSH_TIMEOUT_MS = 4000;
const WEB_PUSH_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function ensureVapidConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:support@clinito.ir";

  if (!publicKey || !privateKey) {
    return false;
  }

  if (!vapidConfigured) {
    setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
  }

  return true;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  tag?: string;
}

/**
 * ارسال پوش نوتیفیکیشن با اولویت بالا (urgency: high) جهت بیدار کردن دستگاه در حالت بسته بودن اپ
 * و تایم‌اوت محدود برای جلوگیری از کندی در زمان اختلال اینترنت بین‌الملل
 */
export async function sendWebPushToUser(
  userId: string,
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; configured: boolean }> {
  if (!ensureVapidConfigured()) {
    return { sent: 0, failed: 0, configured: false };
  }

  const subscriptions = await prisma.clientPushSubscription.findMany({
    where: { userId },
    select: {
      id: true,
      endpoint: true,
      p256dh: true,
      auth: true,
    },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, configured: true };
  }

  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url ?? "/dashboard/inbox",
            icon: payload.icon ?? "/favicon.ico",
            tag: payload.tag ?? `clinito-${Date.now()}`,
          }),
          {
            timeout: WEB_PUSH_TIMEOUT_MS,
            TTL: WEB_PUSH_TTL_SECONDS,
            urgency: "high",
          }
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          err && typeof err === "object" && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;

        if (statusCode === 404 || statusCode === 410) {
          await prisma.clientPushSubscription
            .delete({ where: { id: sub.id } })
            .catch(() => {});
        }
      }
    })
  );

  return { sent, failed, configured: true };
}
