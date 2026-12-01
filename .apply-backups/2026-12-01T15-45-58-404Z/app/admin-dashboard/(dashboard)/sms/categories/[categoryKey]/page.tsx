// app/admin-dashboard/(dashboard)/sms/categories/[categoryKey]/page.tsx
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { TemplateManagerClient } from "@/components/admin-dashboard/sms/TemplateManagerClient";
import {
  DEFAULT_SMS_CATEGORIES,
  type AdminSmsTemplateItem,
  type CategoryVariableButton,
  type KavenegarTokenSlot,
  type SmsApprovalStatus,
  type SmsMessageCategoryItem,
} from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

interface CategoryTemplatesPageProps {
  params: Promise<{ categoryKey: string }>;
}

export default async function CategoryTemplatesPage({
  params,
}: CategoryTemplatesPageProps) {
  const { categoryKey: rawKey } = await params;
  const decodedKey = decodeURIComponent(rawKey || "").trim();

  const [dbCategories, dbTemplates, clinics] = await Promise.all([
    prisma.smsMessageCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.platformSmsTemplate.findMany({
      where: { eventCategory: decodedKey },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.clinic.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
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

  const currentCategory =
    categories.find(
      (c) => c.key.toLowerCase() === decodedKey.toLowerCase()
    ) || {
      id: `custom-cat-${decodedKey}`,
      key: decodedKey,
      title: decodedKey,
      description: null,
      buttons: [],
      isActive: true,
      sortOrder: 0,
    };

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
    <div className="space-y-4 max-w-6xl mx-auto w-full" dir="rtl">
      <div>
        <Button
          render={<Link href="/admin-dashboard/sms/categories" />}
          nativeButton={false}
          variant="ghost"
          size="sm"
          className="gap-1.5 text-xs"
        >
          <ArrowRight className="size-3.5" />
          بازگشت به لیست دسته‌بندی‌ها
        </Button>
      </div>

      <TemplateManagerClient
        initialTemplates={templates}
        clinicOptions={clinics}
        categories={categories}
        lockedCategoryKey={currentCategory.key}
        pageTitle={`الگوهای دسته‌بندی «${currentCategory.title}»`}
        pageDescription={`الگوهای اختصاصی دسته‌بندی ${currentCategory.key} همراه با دکمه‌های متغیر همین بخش`}
      />
    </div>
  );
}
