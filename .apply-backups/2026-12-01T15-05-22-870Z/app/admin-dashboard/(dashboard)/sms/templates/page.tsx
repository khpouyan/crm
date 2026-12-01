// app/admin-dashboard/(dashboard)/sms/templates/page.tsx
import { prisma } from "@/lib/prisma";
import { TemplateManagerClient } from "@/components/admin-dashboard/sms/TemplateManagerClient";
import {
  DEFAULT_ADMIN_SMS_TEMPLATES,
  type AdminSmsTemplateItem,
  type KavenegarTokenSlot,
  type SmsApprovalStatus,
} from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function AdminSmsTemplatesPage() {
  const [dbTemplates, clinics] = await Promise.all([
    prisma.platformSmsTemplate.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.clinic.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const templates: AdminSmsTemplateItem[] =
    dbTemplates.length > 0
      ? dbTemplates.map((t) => ({
          id: t.id,
          key: t.key,
          title: t.title,
          templateName: t.templateName,
          kavenegarTemplateId: t.kavenegarTemplateId,
          clinicIdPrefix: t.clinicIdPrefix,
          eventCategory: t.eventCategory,
          sourceType: t.sourceType === 1 ? 1 : 0,
          sendMethod: t.sendMethod === 2 ? 2 : 1,
          fallBackMethod: [0, 1, 2, 3].includes(t.fallBackMethod)
            ? (t.fallBackMethod as 0 | 1 | 2 | 3)
            : 3,
          switchTTL: t.switchTTL,
          sourceUrl: t.sourceUrl,
          sourceName: t.sourceName,
          primaryLineNumber: t.primaryLineNumber,
          secondaryLineNumber: t.secondaryLineNumber,
          approvalStatus: t.approvalStatus as SmsApprovalStatus,
          patternText: t.patternText,
          textMessage: t.textMessage,
          voiceMessage: t.voiceMessage,
          tokenMapping:
            t.tokenMapping && typeof t.tokenMapping === "object"
              ? (t.tokenMapping as Partial<Record<KavenegarTokenSlot, string>>)
              : {},
          isActive: t.isActive,
        }))
      : DEFAULT_ADMIN_SMS_TEMPLATES;

  return (
    <TemplateManagerClient
      initialTemplates={templates}
      clinicOptions={clinics}
    />
  );
}
