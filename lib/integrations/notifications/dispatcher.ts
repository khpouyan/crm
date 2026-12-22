import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { sendPushViaProvider } from "@/lib/integrations/push/provider";
import {
  parseWebPushSettings,
  type WebPushEventKey,
} from "@/lib/domain/client-portal/web-push-config";
import { renderWebPushTemplate } from "@/lib/domain/web-push/templates";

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
  templateCategoryKey?: string;
  templateVariables?: Record<string, string | number | null | undefined>;
  title: string;
  body: string;
  url?: string;
  metadata?: Record<string, unknown>;
  channels?: NotificationChannel[];
  skipInAppCreate?: boolean;
}

async function resolveClinicPushContext(
  clinicId?: string | null,
  eventKey?: WebPushEventKey
): Promise<{
  allowed: boolean;
  clinicName: string | null;
  clinicLogo: string | null;
}> {
  if (!clinicId) {
    return { allowed: true, clinicName: null, clinicLogo: null };
  }

  try {
    const clinic = await prisma.clinic.findUnique({
      where: { id: clinicId },
      select: {
        name: true,
        logoUrl: true,
        clientPortalConfig: true,
      },
    });

    if (!clinic) {
      return { allowed: false, clinicName: null, clinicLogo: null };
    }

    const settings = parseWebPushSettings(clinic.clientPortalConfig);
    const allowed = settings.enabled && (!eventKey || Boolean(settings[eventKey]));

    return {
      allowed,
      clinicName: clinic.name,
      clinicLogo: clinic.logoUrl,
    };
  } catch {
    return { allowed: true, clinicName: null, clinicLogo: null };
  }
}

async function resolveApprovedWebPushTemplateContent(params: {
  clinicId?: string | null;
  categoryKey?: string;
  variables?: Record<string, string | number | null | undefined>;
  fallbackTitle: string;
  fallbackBody: string;
  clinicName?: string | null;
}): Promise<{ title: string; body: string }> {
  if (!params.categoryKey) {
    return { title: params.fallbackTitle, body: params.fallbackBody };
  }

  try {
    const candidates = await prisma.webPushTemplate.findMany({
      where: {
        categoryKey: params.categoryKey,
        approvalStatus: "Approved",
        isActive: true,
        OR: [
          ...(params.clinicId ? [{ clinicId: params.clinicId }] : []),
          { clinicId: null },
        ],
      },
      orderBy: [{ clinicId: "desc" }, { updatedAt: "desc" }],
      take: 5,
      select: { clinicId: true, title: true, body: true },
    });

    const chosen =
      (params.clinicId
        ? candidates.find((t) => t.clinicId === params.clinicId)
        : null) ?? candidates[0];

    if (!chosen) {
      return { title: params.fallbackTitle, body: params.fallbackBody };
    }

    const vars: Record<string, string | number | null | undefined> = {
      ...(params.clinicName ? { clinicName: params.clinicName } : {}),
      ...(params.variables ?? {}),
    };

    return {
      title: renderWebPushTemplate(chosen.title, vars) || params.fallbackTitle,
      body: renderWebPushTemplate(chosen.body, vars) || params.fallbackBody,
    };
  } catch {
    return { title: params.fallbackTitle, body: params.fallbackBody };
  }
}

function buildClinicBrandedPushPayload(params: {
  clinicName: string | null;
  clinicLogo: string | null;
  title: string;
  body: string;
  url?: string;
  eventKey?: string;
}) {
  const pushTitle = params.clinicName || params.title;
  const pushBody = params.clinicName
    ? `${params.title}\n${params.body}`
    : params.body;

  return {
    title: pushTitle,
    body: pushBody,
    url: params.url ?? "/dashboard/inbox",
    icon: params.clinicLogo || "/favicon.ico",
    tag: params.eventKey ? `clinito-${params.eventKey}` : undefined,
  };
}

export async function dispatchClientNotification(
  input: DispatchNotificationInput
): Promise<void> {
  const channels = new Set<NotificationChannel>(
    input.channels && input.channels.length > 0
      ? input.channels
      : ["IN_APP", "WEB_PUSH"]
  );

  const pushCtx =
    input.clinicId && (channels.has("WEB_PUSH") || input.templateCategoryKey)
      ? await resolveClinicPushContext(input.clinicId, input.eventKey)
      : { allowed: true, clinicName: null, clinicLogo: null };

  const resolvedContent = await resolveApprovedWebPushTemplateContent({
    clinicId: input.clinicId,
    categoryKey: input.templateCategoryKey,
    variables: input.templateVariables,
    fallbackTitle: input.title,
    fallbackBody: input.body,
    clinicName: pushCtx.clinicName,
  });

  if (channels.has("IN_APP") && !input.skipInAppCreate) {
    await prisma.clientNotification
      .create({
        data: {
          clinicId: input.clinicId ?? null,
          clientId: input.clientId ?? null,
          userId: input.userId,
          type: input.type ?? "GENERAL",
          title: resolvedContent.title,
          body: resolvedContent.body,
          metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
        },
      })
      .catch((err) => {
        console.error("dispatchClientNotification IN_APP error:", err);
      });
  }

  if (channels.has("WEB_PUSH") && pushCtx.allowed) {
    const payload = buildClinicBrandedPushPayload({
      clinicName: pushCtx.clinicName,
      clinicLogo: pushCtx.clinicLogo,
      title: resolvedContent.title,
      body: resolvedContent.body,
      url: input.url,
      eventKey: input.eventKey,
    });

    await sendPushViaProvider(input.userId, payload).catch((err) => {
      console.error("dispatchClientNotification WEB_PUSH error:", err);
    });
  }
}

export interface BulkNotificationRecipient {
  userId: string;
  clientId?: string | null;
}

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
    const pushCtx = await resolveClinicPushContext(
      params.clinicId,
      params.eventKey
    );
    if (!pushCtx.allowed) return;

    const payload = buildClinicBrandedPushPayload({
      clinicName: pushCtx.clinicName,
      clinicLogo: pushCtx.clinicLogo,
      title: params.title,
      body: params.body,
      url: params.url,
      eventKey: params.eventKey,
    });

    const CHUNK_SIZE = 20;
    for (let i = 0; i < deduped.length; i += CHUNK_SIZE) {
      const chunk = deduped.slice(i, i + CHUNK_SIZE);
      await Promise.allSettled(
        chunk.map((r) => sendPushViaProvider(r.userId, payload))
      );
    }
  }
}
