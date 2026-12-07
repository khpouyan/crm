// app/admin-dashboard/(dashboard)/sms/templates/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";
import {
  TemplateOperationError,
  deleteKavenegarTemplateById,
  formatTemplateError,
  getKavenegarTemplateById,
  listKavenegarTemplates,
  sanitizeKavenegarTemplateName,
  syncTemplateToKavenegar,
  validateKavenegarTemplatePayload,
  type KavenegarRemoteTemplateDto,
} from "@/lib/integrations/kavenegar/kavenegar-templates";
import type { SmsApprovalStatus } from "@/components/admin-dashboard/sms/types";

export type TemplateDeleteScope = "KAVENEGAR" | "DB";

async function requireSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session_token")?.value;
  if (!token) {
    throw new TemplateOperationError("SYSTEM", "نشست سوپرادمین معتبر نیست.");
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: { systemAdmins: true },
      },
    },
  });

  if (
    !session ||
    session.expiresAt < new Date() ||
    !session.user?.systemAdmins?.length
  ) {
    throw new TemplateOperationError("SYSTEM", "دسترسی سوپرادمین تایید نشد.");
  }

  return session.user;
}

function normalizeApprovalStatusFromKavenegar(
  raw?: string | null
): SmsApprovalStatus {
  const v = (raw || "").trim().toLowerCase();
  if (
    v === "approved" ||
    v === "تایید شده" ||
    v === "تأیید شده" ||
    v.includes("approv") ||
    v.includes("تایید") ||
    v.includes("تأیید")
  ) {
    return "Approved";
  }
  if (
    v === "rejected" ||
    v === "رد شده" ||
    v.includes("reject") ||
    v.includes("رد")
  ) {
    return "Rejected";
  }
  return "PendingReview";
}

function pickBestTemplateMessage(
  remote: KavenegarRemoteTemplateDto,
  fallbackExisting?: string | null
): string {
  const smsMsg = (remote.smsMessage || "").trim();
  const callMsg = (remote.callMessage || "").trim();

  const chosen = smsMsg || callMsg;
  if (chosen && chosen.toLowerCase() !== "token") {
    return chosen;
  }
  if (
    fallbackExisting &&
    fallbackExisting.trim() &&
    fallbackExisting.trim().toLowerCase() !== "token"
  ) {
    return fallbackExisting.trim();
  }
  return chosen || fallbackExisting || "";
}

export async function syncTemplatesFromKavenegarAction() {
  try {
    await requireSuperAdmin();
    const { entries } = await listKavenegarTemplates(1);

    for (const item of entries) {
      let remote = item;
      const remoteId = String(remote.id ?? "").trim();
      const remoteName = String(remote.name ?? "").trim();
      if (!remoteName) continue;

      const hasFullText =
        Boolean((remote.smsMessage || "").trim()) ||
        Boolean((remote.callMessage || "").trim());

      if (!hasFullText && remoteId) {
        try {
          const detailed = await getKavenegarTemplateById(remoteId);
          if (detailed) {
            remote = {
              ...remote,
              smsMessage: detailed.smsMessage ?? remote.smsMessage,
              callMessage: detailed.callMessage ?? remote.callMessage,
              approvalStatus: detailed.approvalStatus ?? remote.approvalStatus,
              primaryLineNumber:
                detailed.primaryLineNumber ?? remote.primaryLineNumber,
              secondaryLineNumber:
                detailed.secondaryLineNumber ?? remote.secondaryLineNumber,
              switchTTL: detailed.switchTTL ?? remote.switchTTL,
              sendPriority: detailed.sendPriority ?? remote.sendPriority,
            };
          }
        } catch {
          // استفاده از اطلاعات لیست در صورت عدم دریافت جزئیات تکی
        }
      }

      const existing = await prisma.platformSmsTemplate.findFirst({
        where: {
          OR: [
            ...(remoteId ? [{ kavenegarTemplateId: remoteId }] : []),
            { templateName: remoteName },
          ],
        },
      });

      const status = normalizeApprovalStatusFromKavenegar(
        remote.approvalStatus ?? existing?.approvalStatus
      );
      const sendMethod: 1 | 2 =
        String(remote.sendPriority || "").toLowerCase() === "call"
          ? 2
          : existing?.sendMethod === 2
          ? 2
          : 1;

      const fullPatternText = pickBestTemplateMessage(
        remote,
        existing?.patternText || existing?.textMessage || existing?.voiceMessage
      );

      const nextRemoteId = remoteId || existing?.kavenegarTemplateId || null;
      const nextPatternText =
        fullPatternText || existing?.patternText || "%token";
      const nextTextMessage =
        (remote.smsMessage && remote.smsMessage.trim()) ||
        existing?.textMessage ||
        fullPatternText ||
        null;
      const nextVoiceMessage =
        (remote.callMessage && remote.callMessage.trim()) ||
        existing?.voiceMessage ||
        null;
      const nextPrimaryLine =
        remote.primaryLineNumber ?? existing?.primaryLineNumber ?? null;
      const nextSecondaryLine =
        remote.secondaryLineNumber ?? existing?.secondaryLineNumber ?? null;
      const nextSwitchTTL = remote.switchTTL ?? existing?.switchTTL ?? null;

      try {
        if (existing) {
          const hasChanges =
            (existing.kavenegarTemplateId || null) !== nextRemoteId ||
            existing.templateName !== remoteName ||
            existing.approvalStatus !== status ||
            existing.patternText !== nextPatternText ||
            (existing.textMessage || null) !== nextTextMessage ||
            (existing.voiceMessage || null) !== nextVoiceMessage ||
            (existing.primaryLineNumber || null) !== nextPrimaryLine ||
            (existing.secondaryLineNumber || null) !== nextSecondaryLine ||
            (existing.switchTTL ?? null) !== nextSwitchTTL;

          if (!hasChanges) {
            continue;
          }

          await prisma.platformSmsTemplate.update({
            where: { id: existing.id },
            data: {
              kavenegarTemplateId: nextRemoteId,
              templateName: remoteName,
              approvalStatus: status,
              patternText: nextPatternText,
              textMessage: nextTextMessage,
              voiceMessage: nextVoiceMessage,
              primaryLineNumber: nextPrimaryLine,
              secondaryLineNumber: nextSecondaryLine,
              switchTTL: nextSwitchTTL,
            },
          });
        } else {
          const safeKey = `kv_${remoteName
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "")}_${Date.now().toString().slice(-4)}`;
          await prisma.platformSmsTemplate.create({
            data: {
              key: safeKey,
              title: remoteName,
              templateName: remoteName,
              kavenegarTemplateId: remoteId || null,
              sendMethod,
              approvalStatus: status,
              patternText: nextPatternText,
              textMessage: nextTextMessage,
              voiceMessage: nextVoiceMessage,
              primaryLineNumber: nextPrimaryLine,
              secondaryLineNumber: nextSecondaryLine,
              switchTTL: nextSwitchTTL,
              isActive: true,
            },
          });
        }
      } catch (dbErr) {
        throw new TemplateOperationError(
          "SYSTEM",
          `خطا در ذخیره الگوی دریافت‌شده در دیتابیس: ${
            dbErr instanceof Error ? dbErr.message : "خطای دیتابیس"
          }`
        );
      }
    }

    revalidatePath("/admin-dashboard/sms/templates");
    return { success: true, syncedCount: entries.length };
  } catch (err: unknown) {
    return {
      success: false,
      ...formatTemplateError(
        err,
        "خطا در دریافت و همگام‌سازی لیست الگوها."
      ),
    };
  }
}

export async function saveAndSendTemplateToKavenegarAction(input: {
  id?: string;
  key: string;
  title: string;
  templateName: string;
  kavenegarTemplateId?: string | null;
  clinicIdPrefix?: string | null;
  eventCategory: string;
  sourceType: 0 | 1;
  sendMethod: 1 | 2;
  fallBackMethod: 0 | 1 | 2 | 3;
  switchTTL?: number | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  primaryLineNumber?: string | null;
  secondaryLineNumber?: string | null;
  patternText: string;
  textMessage?: string | null;
  voiceMessage?: string | null;
  tokenMapping: Record<string, string>;
  isActive: boolean;
  sendToKavenegar: boolean;
}) {
  try {
    await requireSuperAdmin();

    const cleanTitle = String(input.title || "").trim();
    const cleanPattern = String(input.patternText || "").trim();
    const formattedName = sanitizeKavenegarTemplateName(
      String(input.templateName || ""),
      input.clinicIdPrefix
    );

    if (!cleanTitle || !formattedName || !cleanPattern) {
      throw new TemplateOperationError(
        "SYSTEM",
        "عنوان الگو، نام انگلیسی الگو و متن الگو الزامی است."
      );
    }

    const resolvedSourceType: 0 | 1 = Number(input.sourceType) === 1 ? 1 : 0;
    const resolvedSendMethod: 1 | 2 = Number(input.sendMethod) === 2 ? 2 : 1;
    const rawFallback = Number(input.fallBackMethod);
    const resolvedFallback: 0 | 1 | 2 | 3 = [0, 1, 2, 3].includes(rawFallback)
      ? (rawFallback as 0 | 1 | 2 | 3)
      : 3;

    const resolvedSwitchTTL =
      resolvedFallback === 1 || resolvedFallback === 2
        ? Math.max(1, Math.min(5, Number(input.switchTTL) || 2))
        : null;

    const resolvedTextMessage =
      String(input.textMessage || "").trim() ||
      (resolvedSendMethod === 1 || resolvedFallback === 1 ? cleanPattern : "");
    const resolvedVoiceMessage =
      String(input.voiceMessage || "").trim() ||
      (resolvedSendMethod === 2 || resolvedFallback === 2 ? cleanPattern : "");

    const validation = validateKavenegarTemplatePayload({
      name: formattedName,
      sendMethod: resolvedSendMethod,
      fallBackMethod: resolvedFallback,
      switchTTL: resolvedSwitchTTL,
      textMessage: resolvedTextMessage,
      voiceMessage: resolvedVoiceMessage,
    });

    if (!validation.valid) {
      throw new TemplateOperationError(
        "SYSTEM",
        validation.error || "اعتبارسنجی الگو ناموفق بود."
      );
    }

    let remoteTemplateId = String(input.kavenegarTemplateId || "").trim() || null;
    const nextApprovalStatus: SmsApprovalStatus = "PendingReview";

    if (input.sendToKavenegar) {
      const synced = await syncTemplateToKavenegar({
        templateId: remoteTemplateId,
        name: formattedName,
        sourceType: resolvedSourceType,
        sendMethod: resolvedSendMethod,
        sourceUrl: String(input.sourceUrl || "").trim() || undefined,
        sourceName: String(input.sourceName || "").trim() || undefined,
        fallBackMethod: resolvedFallback,
        primaryLineNumber:
          String(input.primaryLineNumber || "").trim() || undefined,
        secondaryLineNumber:
          String(input.secondaryLineNumber || "").trim() || undefined,
        switchTTL: resolvedSwitchTTL,
        textMessage: resolvedTextMessage || undefined,
        voiceMessage: resolvedVoiceMessage || undefined,
      });
      if (synced.templateId) {
        remoteTemplateId = synced.templateId;
      }
    }

    const cleanKey =
      String(input.key || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_") ||
      `tpl_${formattedName.toLowerCase()}`;

    const safeMapping =
      input.tokenMapping && typeof input.tokenMapping === "object"
        ? input.tokenMapping
        : {};

    const dbPayload = {
      key: cleanKey,
      title: cleanTitle,
      templateName: formattedName,
      kavenegarTemplateId: remoteTemplateId,
      clinicIdPrefix: String(input.clinicIdPrefix || "").trim() || null,
      eventCategory: String(input.eventCategory || "APPOINTMENT"),
      sourceType: resolvedSourceType,
      sendMethod: resolvedSendMethod,
      fallBackMethod: resolvedFallback,
      switchTTL: resolvedSwitchTTL,
      sourceUrl: String(input.sourceUrl || "").trim() || null,
      sourceName: String(input.sourceName || "").trim() || null,
      primaryLineNumber:
        String(input.primaryLineNumber || "").trim() || null,
      secondaryLineNumber:
        String(input.secondaryLineNumber || "").trim() || null,
      approvalStatus: nextApprovalStatus,
      patternText: cleanPattern,
      textMessage: resolvedTextMessage || null,
      voiceMessage: resolvedVoiceMessage || null,
      tokenMapping: safeMapping as never,
      isActive: Boolean(input.isActive),
    };

    try {
      if (input.id) {
        await prisma.platformSmsTemplate.update({
          where: { id: input.id },
          data: dbPayload,
        });
      } else {
        await prisma.platformSmsTemplate.upsert({
          where: { key: cleanKey },
          update: dbPayload,
          create: dbPayload,
        });
      }
    } catch (dbErr) {
      throw new TemplateOperationError(
        "SYSTEM",
        `خطا در ذخیره الگو در دیتابیس: ${
          dbErr instanceof Error ? dbErr.message : "خطای دیتابیس"
        }`
      );
    }

    revalidatePath("/admin-dashboard/sms/templates");
    return { success: true, templateName: formattedName };
  } catch (err: unknown) {
    return {
      success: false,
      ...formatTemplateError(err, "خطا در ذخیره یا ارسال الگو."),
    };
  }
}

export async function deleteTemplateAction(
  id: string,
  kavenegarTemplateId?: string | null,
  scope: TemplateDeleteScope = "KAVENEGAR"
) {
  try {
    await requireSuperAdmin();

    const isLocalDefaultId = id.startsWith("default-tpl-");
    let dbRecord: {
      kavenegarTemplateId: string | null;
      templateName: string;
    } | null = null;

    if (!isLocalDefaultId) {
      try {
        dbRecord = await prisma.platformSmsTemplate.findUnique({
          where: { id },
          select: { kavenegarTemplateId: true, templateName: true },
        });
      } catch (dbErr) {
        throw new TemplateOperationError(
          "SYSTEM",
          `خطا در خواندن الگو از دیتابیس: ${
            dbErr instanceof Error ? dbErr.message : "خطای دیتابیس"
          }`
        );
      }
    }

    let deletedFromKavenegar = false;
    let endpoint404Empty = false;

    if (scope === "KAVENEGAR") {
      let targetRemoteId = String(
        kavenegarTemplateId || dbRecord?.kavenegarTemplateId || ""
      ).trim();
      const targetTemplateName = String(dbRecord?.templateName || "").trim();

      if (!targetRemoteId && targetTemplateName) {
        const { entries } = await listKavenegarTemplates(1);
        const matched = entries.find(
          (e) => e.name.toLowerCase() === targetTemplateName.toLowerCase()
        );
        if (matched?.id) {
          targetRemoteId = String(matched.id).trim();
        }
      }

      if (!targetRemoteId) {
        throw new TemplateOperationError(
          "KAVENEGAR",
          "شناسه الگو در کاوه‌نگار یافت نشد. می‌توانید از گزینه «حذف از دیتابیس» استفاده کنید."
        );
      }

      const res = await deleteKavenegarTemplateById(targetRemoteId);
      deletedFromKavenegar = res.deleted;
      endpoint404Empty = res.endpoint404Empty;
    }

    if (!isLocalDefaultId) {
      try {
        await prisma.platformSmsTemplate.deleteMany({ where: { id } });
      } catch (dbErr) {
        throw new TemplateOperationError(
          "SYSTEM",
          `خطا در حذف الگو از دیتابیس: ${
            dbErr instanceof Error ? dbErr.message : "خطای دیتابیس"
          }`
        );
      }
    }

    revalidatePath("/admin-dashboard/sms/templates");
    return {
      success: true,
      scope,
      isLocalDefault: isLocalDefaultId,
      deletedFromKavenegar,
      endpoint404Empty,
    };
  } catch (err: unknown) {
    return {
      success: false,
      ...formatTemplateError(err, "خطا در حذف الگو."),
    };
  }
}
