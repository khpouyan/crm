// app/admin-dashboard/(dashboard)/sms/templates/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  deleteKavenegarTemplateById,
  listKavenegarTemplates,
  sanitizeKavenegarTemplateName,
  syncTemplateToKavenegar,
  validateKavenegarTemplatePayload,
} from "@/lib/kavenegar/kavenegar-templates";
import type { SmsApprovalStatus } from "@/components/admin-dashboard/sms/types";

async function requireSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session_token")?.value;
  if (!token) {
    throw new Error("نشست سوپرادمین معتبر نیست.");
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
    throw new Error("دسترسی سوپرادمین تایید نشد.");
  }

  return session.user;
}

function normalizeApprovalStatusFromKavenegar(
  raw?: string | null
): SmsApprovalStatus {
  const v = (raw || "").trim().toLowerCase();
  if (v === "approved" || v === "تایید شده") return "Approved";
  if (v === "rejected" || v === "رد شده") return "Rejected";
  return "PendingReview";
}

export async function syncTemplatesFromKavenegarAction() {
  try {
    await requireSuperAdmin();
    const { entries } = await listKavenegarTemplates(1);

    for (const remote of entries) {
      const remoteId = String(remote.id ?? "").trim();
      const remoteName = String(remote.name ?? "").trim();
      if (!remoteName) continue;

      const status = normalizeApprovalStatusFromKavenegar(remote.approvalStatus);
      const sendMethod: 1 | 2 =
        String(remote.sendPriority || "").toLowerCase() === "call" ? 2 : 1;
      const patternText =
        (sendMethod === 2 ? remote.callMessage : remote.smsMessage) ||
        remote.smsMessage ||
        remote.callMessage ||
        "";

      const existing = await prisma.platformSmsTemplate.findFirst({
        where: {
          OR: [
            ...(remoteId ? [{ kavenegarTemplateId: remoteId }] : []),
            { templateName: remoteName },
          ],
        },
      });

      if (existing) {
        await prisma.platformSmsTemplate.update({
          where: { id: existing.id },
          data: {
            kavenegarTemplateId: remoteId || existing.kavenegarTemplateId,
            templateName: remoteName,
            approvalStatus: status,
            textMessage: remote.smsMessage ?? existing.textMessage,
            voiceMessage: remote.callMessage ?? existing.voiceMessage,
            primaryLineNumber:
              remote.primaryLineNumber ?? existing.primaryLineNumber,
            secondaryLineNumber:
              remote.secondaryLineNumber ?? existing.secondaryLineNumber,
            switchTTL: remote.switchTTL ?? existing.switchTTL,
          },
        });
      } else {
        const safeKey = `kv_${remoteName.toLowerCase().replace(/[^a-z0-9]/g, "")}_${Date.now().toString().slice(-4)}`;
        await prisma.platformSmsTemplate.create({
          data: {
            key: safeKey,
            title: remoteName,
            templateName: remoteName,
            kavenegarTemplateId: remoteId || null,
            sendMethod,
            approvalStatus: status,
            patternText: patternText || "%token",
            textMessage: remote.smsMessage || null,
            voiceMessage: remote.callMessage || null,
            primaryLineNumber: remote.primaryLineNumber || null,
            secondaryLineNumber: remote.secondaryLineNumber || null,
            switchTTL: remote.switchTTL ?? null,
            isActive: true,
          },
        });
      }
    }

    revalidatePath("/admin-dashboard/sms/templates");
    return { success: true, syncedCount: entries.length };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در دریافت و همگام‌سازی لیست الگوها از کاوه‌نگار.",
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

    const cleanTitle = input.title.trim();
    const cleanPattern = input.patternText.trim();
    const formattedName = sanitizeKavenegarTemplateName(
      input.templateName,
      input.clinicIdPrefix
    );

    if (!cleanTitle || !formattedName || !cleanPattern) {
      return {
        success: false,
        error: "عنوان الگو، نام انگلیسی الگو و متن الگو الزامی است.",
      };
    }

    const resolvedTextMessage =
      input.textMessage?.trim() ||
      (input.sendMethod === 1 || input.fallBackMethod === 1
        ? cleanPattern
        : "");
    const resolvedVoiceMessage =
      input.voiceMessage?.trim() ||
      (input.sendMethod === 2 || input.fallBackMethod === 2
        ? cleanPattern
        : "");

    const validation = validateKavenegarTemplatePayload({
      name: formattedName,
      sendMethod: input.sendMethod,
      fallBackMethod: input.fallBackMethod,
      switchTTL: input.switchTTL,
      textMessage: resolvedTextMessage,
      voiceMessage: resolvedVoiceMessage,
    });

    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    let remoteTemplateId = input.kavenegarTemplateId?.trim() || null;
    let nextApprovalStatus: SmsApprovalStatus = "PendingReview";

    if (input.sendToKavenegar) {
      const synced = await syncTemplateToKavenegar({
        templateId: remoteTemplateId,
        name: formattedName,
        sourceType: input.sourceType,
        sendMethod: input.sendMethod,
        sourceUrl: input.sourceUrl?.trim() || undefined,
        sourceName: input.sourceName?.trim() || undefined,
        fallBackMethod: input.fallBackMethod,
        primaryLineNumber: input.primaryLineNumber?.trim() || undefined,
        secondaryLineNumber: input.secondaryLineNumber?.trim() || undefined,
        switchTTL: input.switchTTL,
        textMessage: resolvedTextMessage || undefined,
        voiceMessage: resolvedVoiceMessage || undefined,
      });
      if (synced.templateId) {
        remoteTemplateId = synced.templateId;
      }
      nextApprovalStatus = "PendingReview";
    }

    const cleanKey =
      input.key.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_") ||
      `tpl_${formattedName.toLowerCase()}`;

    const dbPayload = {
      key: cleanKey,
      title: cleanTitle,
      templateName: formattedName,
      kavenegarTemplateId: remoteTemplateId,
      clinicIdPrefix: input.clinicIdPrefix?.trim() || null,
      eventCategory: input.eventCategory || "APPOINTMENT",
      sourceType: input.sourceType,
      sendMethod: input.sendMethod,
      fallBackMethod: input.fallBackMethod,
      switchTTL: input.switchTTL ?? null,
      sourceUrl: input.sourceUrl?.trim() || null,
      sourceName: input.sourceName?.trim() || null,
      primaryLineNumber: input.primaryLineNumber?.trim() || null,
      secondaryLineNumber: input.secondaryLineNumber?.trim() || null,
      approvalStatus: nextApprovalStatus,
      patternText: cleanPattern,
      textMessage: resolvedTextMessage || null,
      voiceMessage: resolvedVoiceMessage || null,
      tokenMapping: input.tokenMapping as never,
      isActive: Boolean(input.isActive),
    };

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

    revalidatePath("/admin-dashboard/sms/templates");
    return { success: true, templateName: formattedName };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ذخیره یا ارسال الگو به کاوه‌نگار.",
    };
  }
}

export async function deleteTemplateAction(
  id: string,
  kavenegarTemplateId?: string | null
) {
  try {
    await requireSuperAdmin();
    if (kavenegarTemplateId) {
      await deleteKavenegarTemplateById(kavenegarTemplateId);
    }
    await prisma.platformSmsTemplate.delete({ where: { id } });
    revalidatePath("/admin-dashboard/sms/templates");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف الگو.",
    };
  }
}
