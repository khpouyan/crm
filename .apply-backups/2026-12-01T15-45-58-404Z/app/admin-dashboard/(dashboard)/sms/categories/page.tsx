// app/admin-dashboard/(dashboard)/sms/categories/page.tsx
import { prisma } from "@/lib/prisma";
import { SmsCategoryManager } from "@/components/admin-dashboard/sms/SmsCategoryManager";
import {
  DEFAULT_SMS_CATEGORIES,
  type AdminSmsTemplateItem,
  type CategoryVariableButton,
  type KavenegarTokenSlot,
  type SmsApprovalStatus,
  type SmsMessageCategoryItem,
} from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function AdminSmsCategoriesPage() {
  const [dbCategories, dbTemplates] = await Promise.all([
    prisma.smsMessageCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.platformSmsTemplate.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const categories: SmsMessageCategoryItem[] =
    dbCategories.length > 0
      ? dbCategories.map((c) => ({
          id: c.id,
          key: c.key,
          title: c.title,
          description: c.description,
          buttons: Array.isArray(c.buttons)
            ? (c.buttons as unknown as CategoryVariableButton[])
            : [],
          isActive: c.isActive,
          sortOrder: c.sortOrder,
        }))
      : DEFAULT_SMS_CATEGORIES;

  const templates: AdminSmsTemplateItem[] = dbTemplates.map((t) => ({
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
  }));

  return (
    <SmsCategoryManager
      initialCategories={categories}
      templates={templates}
    />
  );
}
