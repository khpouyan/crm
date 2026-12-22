import { sendWebPushToUser, type WebPushPayload } from "@/lib/integrations/web-push";

export type WebPushProviderName = "self_hosted_vapid" | "kavenegar";

export function getActiveWebPushProvider(): WebPushProviderName {
  const raw = (process.env.WEB_PUSH_PROVIDER || "self_hosted_vapid")
    .trim()
    .toLowerCase();
  if (raw === "kavenegar") return "kavenegar";
  return "self_hosted_vapid";
}

/**
 * لایه انتزاعی ارسال وب‌پوش (جدا از پیامک کاوه‌نگار)
 * در حال حاضر روی VAPID سرور خودمان اجرا می‌شود و در آینده با تغییر WEB_PUSH_PROVIDER
 * به وب‌پوش کاوه‌نگار متصل خواهد شد.
 */
export async function sendPushViaProvider(
  userId: string,
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; provider: WebPushProviderName }> {
  const provider = getActiveWebPushProvider();

  if (provider === "kavenegar") {
    // TODO: اتصال به API وب‌پوش کاوه‌نگار در صورت فعال‌سازی در آینده
    return { sent: 0, failed: 0, provider };
  }

  const res = await sendWebPushToUser(userId, payload);
  return { sent: res.sent, failed: res.failed, provider };
}
