import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { sendWebPushToUser } from "@/lib/integrations/web-push";
import {
  parseWebPushSettings,
  type WebPushEventKey,
} from "@/lib/domain/client-portal/web-push-config";

export type NotificationChannel =
  | "IN_APP"
  | "WEB_PUSH"
  | "SMS"
  | "BALE"
  | "TELEGRAM"
  | "WHATSAPP"
  | "INSTAGRAM";

export type ClientNotificationType =
  | "GENERAL"
  | "APPOINTMENT"
  | "WALLET"
  | "REWARD"
  | "CALL_CENTER";

export interface DispatchNotificationInput {
  userId: string;
  clinicId?: string | null;
  clientId?: string | null;
  type?: ClientNotificationType;
  eventKey?: WebPushEventKey;
  title: string;
  body: string;
  url?: string;
  metadata?: Record<string, unknown>;
  channels?: NotificationChannel[];
  /** اگر true باشد، ClientNotification قبلاً داخل تراکنش ذخیره شده و فقط کانال‌های بیرونی ارسال می‌شوند */
  skipInAppCreate?: boolean;
}

async function isWebPushEnabledForEvent(
  clinicId?: string | null,
  eventKey?: WebPushEventKey
): Promise<boolean> {
  if (!clinicId) return true;

  try {
    const clinic = await prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { clientPortalConfig: true },
    });
    const settings = parseWebPushSettings(clinic?.clientPortalConfig);
    if (!settings.enabled) return false;
    if (eventKey && !settings[eventKey]) return false;
    return true;
  } catch {
    return true;
  }
}

/**
 * ارسال اعلان چندکاناله به یک مراجع
 * - IN_APP همیشه در دیتابیس ذخیره می‌شود (۱۰۰٪ پایدار در اینترنت ملی)
 * - WEB_PUSH بر اساس تنظیمات وب پوش کلینیک و با تایم‌اوت محدود ارسال می‌شود
 * - کانال‌های پیام‌رسان (بله، تلگرام، واتساپ، اینستاگرام) آماده اتصال آداپتور هستند
 */
export async function dispatchClientNotification(
  input: DispatchNotificationInput
): Promise<void> {
  const channels = new Set<NotificationChannel>(
    input.channels && input.channels.length > 0
      ? input.channels
      : ["IN_APP", "WEB_PUSH"]
  );

  if (channels.has("IN_APP") && !input.skipInAppCreate) {
    await prisma.clientNotification
      .create({
        data: {
          clinicId: input.clinicId ?? null,
          clientId: input.clientId ?? null,
          userId: input.userId,
          type: input.type ?? "GENERAL",
          title: input.title,
          body: input.body,
          metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
        },
      })
      .catch((err) => {
        console.error("dispatchClientNotification IN_APP error:", err);
      });
  }

  if (channels.has("WEB_PUSH")) {
    const allowed = await isWebPushEnabledForEvent(
      input.clinicId,
      input.eventKey
    );
    if (allowed) {
      await sendWebPushToUser(input.userId, {
        title: input.title,
        body: input.body,
        url: input.url ?? "/dashboard/inbox",
      }).catch((err) => {
        console.error("dispatchClientNotification WEB_PUSH error:", err);
      });
    }
  }
}

export interface BulkNotificationRecipient {
  userId: string;
  clientId?: string | null;
}

/**
 * ارسال گروهی اعلان (مثلاً برای کدهای تخفیف و آفرهای کلینیک)
 */
export async function dispatchBulkClientNotifications(params: {
  clinicId: string;
  recipients: BulkNotificationRecipient[];
  type?: ClientNotificationType;
  eventKey?: WebPushEventKey;
  title: string;
  body: string;
  url?: string;
  metadata?: Record<string, unknown>;
  channels?: NotificationChannel[];
}): Promise<void> {
  if (params.recipients.length === 0) return;

  const channels = new Set<NotificationChannel>(
    params.channels && params.channels.length > 0
      ? params.channels
      : ["IN_APP", "WEB_PUSH"]
  );

  const uniqueByUser = new Map<string, BulkNotificationRecipient>();
  for (const r of params.recipients) {
    if (r.userId && !uniqueByUser.has(r.userId)) {
      uniqueByUser.set(r.userId, r);
    }
  }
  const deduped = Array.from(uniqueByUser.values());

  if (channels.has("IN_APP")) {
    await prisma.clientNotification
      .createMany({
        data: deduped.map((r) => ({
          clinicId: params.clinicId,
          clientId: r.clientId ?? null,
          userId: r.userId,
          type: params.type ?? "REWARD",
          title: params.title,
          body: params.body,
          metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
        })),
      })
      .catch((err) => {
        console.error("dispatchBulkClientNotifications IN_APP error:", err);
      });
  }

  if (channels.has("WEB_PUSH")) {
    const allowed = await isWebPushEnabledForEvent(
      params.clinicId,
      params.eventKey
    );
    if (!allowed) return;

    const CHUNK_SIZE = 20;
    for (let i = 0; i < deduped.length; i += CHUNK_SIZE) {
      const chunk = deduped.slice(i, i + CHUNK_SIZE);
      await Promise.allSettled(
        chunk.map((r) =>
          sendWebPushToUser(r.userId, {
            title: params.title,
            body: params.body,
            url: params.url ?? "/dashboard/inbox",
          })
        )
      );
    }
  }
}
