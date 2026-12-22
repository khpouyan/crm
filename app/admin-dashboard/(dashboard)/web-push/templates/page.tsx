import { prisma } from "@/lib/core/prisma";
import type { WebPushVariableButton } from "@/lib/domain/web-push/templates";
import { AdminWebPushTemplatesClient } from "@/components/admin-dashboard/web-push/templates-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "مدیریت الگوهای وب‌پوش | پنل ادمین",
};

export default async function AdminWebPushTemplatesPage() {
  const [categories, templates] = await Promise.all([
    prisma.webPushCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.webPushTemplate.findMany({
      include: {
        clinic: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    }),
  ]);

  return (
    <AdminWebPushTemplatesClient
      categories={categories.map((c) => ({
        key: c.key,
        title: c.title,
        buttons: Array.isArray(c.buttons)
          ? (c.buttons as unknown as WebPushVariableButton[])
          : [],
      }))}
      templates={templates.map((t) => ({
        id: t.id,
        categoryKey: t.categoryKey,
        clinicId: t.clinicId,
        clinicName: t.clinic?.name ?? null,
        title: t.title,
        body: t.body,
        approvalStatus: t.approvalStatus as
          | "Approved"
          | "PendingReview"
          | "Rejected",
        rejectionReason: t.rejectionReason,
        isActive: t.isActive,
      }))}
    />
  );
}
