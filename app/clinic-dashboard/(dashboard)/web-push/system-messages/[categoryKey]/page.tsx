import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import type { WebPushVariableButton } from "@/lib/domain/web-push/templates";
import { ClinicWebPushCategoryDetailClient } from "@/components/clinic-dashboard/web-push/system-category-detail-client";

export const dynamic = "force-dynamic";

export default async function ClinicWebPushCategoryDetailPage({
  params,
}: {
  params: Promise<{ categoryKey: string }>;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const { categoryKey: rawKey } = await params;
  const categoryKey = decodeURIComponent(rawKey || "").trim();

  const [category, templates] = await Promise.all([
    prisma.webPushCategory.findUnique({ where: { key: categoryKey } }),
    prisma.webPushTemplate.findMany({
      where: {
        categoryKey,
        OR: [{ clinicId: null }, { clinicId: ctx.clinicId }],
      },
      orderBy: [{ createdAt: "desc" }],
    }),
  ]);

  return (
    <ClinicWebPushCategoryDetailClient
      clinicName={ctx.clinic.name}
      categoryKey={categoryKey}
      categoryTitle={category?.title || categoryKey}
      buttons={
        Array.isArray(category?.buttons)
          ? (category.buttons as unknown as WebPushVariableButton[])
          : []
      }
      templates={templates.map((t) => ({
        id: t.id,
        title: t.title,
        body: t.body,
        isPlatformDefault: !t.clinicId,
        isActive: t.isActive,
        approvalStatus: t.approvalStatus,
        rejectionReason: t.rejectionReason,
      }))}
    />
  );
}
