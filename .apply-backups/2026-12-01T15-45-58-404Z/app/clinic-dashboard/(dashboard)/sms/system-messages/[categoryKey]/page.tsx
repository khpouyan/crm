// app/clinic-dashboard/(dashboard)/sms/system-messages/[categoryKey]/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { SystemCategoryDetailClient } from "@/components/clinic-dashboard/sms/SystemCategoryDetailClient";
import {
  DEFAULT_CLINIC_SYSTEM_CATEGORIES,
  type ClinicSystemMessageItem,
} from "@/components/clinic-dashboard/sms/clinic-sms-utils";
import type { CategoryVariableButton } from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function ClinicSystemCategoryDetailPage({
  params,
}: {
  params: Promise<{ categoryKey: string }>;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const { categoryKey: rawKey } = await params;
  const categoryKey = decodeURIComponent(rawKey || "").trim();

  const [clinicData, dbCategory, dbTemplates] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: {
        id: true,
        name: true,
        landlinePhone: true,
        secondaryPhone: true,
        city: true,
        province: true,
        address: true,
      },
    }),
    prisma.smsMessageCategory.findUnique({
      where: { key: categoryKey },
    }),
    prisma.platformSmsTemplate.findMany({
      where: { eventCategory: categoryKey },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const fallbackCat = DEFAULT_CLINIC_SYSTEM_CATEGORIES.find(
    (c) => c.key === categoryKey
  );

  const category = dbCategory
    ? {
        key: dbCategory.key,
        title: dbCategory.title,
        description: dbCategory.description,
        isEnabled: dbCategory.isActive,
        messagesCount: dbTemplates.length + 1,
        buttons: Array.isArray(dbCategory.buttons)
          ? (dbCategory.buttons as unknown as CategoryVariableButton[])
          : [],
      }
    : fallbackCat || {
        key: categoryKey,
        title: categoryKey,
        description: null,
        isEnabled: true,
        messagesCount: dbTemplates.length + 1,
        buttons: DEFAULT_CLINIC_SYSTEM_CATEGORIES[0].buttons,
      };

  const clinicInfo = {
    id: ctx.clinicId,
    name: clinicData?.name || ctx.clinic.name,
    phone: clinicData?.landlinePhone || clinicData?.secondaryPhone || ctx.phone,
    city: clinicData?.city,
    province: clinicData?.province,
    address: clinicData?.address,
  };

  const defaultAdminItem: ClinicSystemMessageItem = {
    id: `admin-def-${category.key}`,
    categoryKey: category.key,
    title: category.title,
    templateName: `default-${category.key.toLowerCase()}`,
    patternText: `%token عزیز، ${category.title} شما در ${clinicInfo.name} ثبت شد.`,
    sendMethod: 1,
    isDefaultAdmin: true,
    isActive: true,
    approvalStatus: "Approved",
  };

  const clinicAndAdminTemplates: ClinicSystemMessageItem[] = dbTemplates.map(
    (t) => ({
      id: t.id,
      categoryKey: t.eventCategory,
      title: t.title,
      templateName: t.templateName,
      patternText: t.patternText,
      sendMethod: t.sendMethod === 2 ? 2 : 1,
      isDefaultAdmin: !t.clinicIdPrefix,
      isActive: t.isActive,
      approvalStatus: t.approvalStatus,
    })
  );

  return (
    <SystemCategoryDetailClient
      clinic={clinicInfo}
      category={category}
      messages={[defaultAdminItem, ...clinicAndAdminTemplates]}
    />
  );
}
