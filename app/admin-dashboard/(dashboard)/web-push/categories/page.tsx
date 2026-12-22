import { prisma } from "@/lib/core/prisma";
import type { WebPushVariableButton } from "@/lib/domain/web-push/templates";
import { AdminWebPushCategoriesClient } from "@/components/admin-dashboard/web-push/categories-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "دسته‌بندی و دکمه‌های وب‌پوش | پنل ادمین",
};

export default async function AdminWebPushCategoriesPage() {
  const [categories, templateCounts] = await Promise.all([
    prisma.webPushCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.webPushTemplate.groupBy({
      by: ["categoryKey"],
      _count: { id: true },
    }),
  ]);

  const countMap = new Map(
    templateCounts.map((row) => [row.categoryKey, row._count.id])
  );

  return (
    <AdminWebPushCategoriesClient
      categories={categories.map((c) => ({
        id: c.id,
        key: c.key,
        title: c.title,
        description: c.description,
        buttons: Array.isArray(c.buttons)
          ? (c.buttons as unknown as WebPushVariableButton[])
          : [],
        isActive: c.isActive,
        sortOrder: c.sortOrder,
        templatesCount: countMap.get(c.key) ?? 0,
      }))}
    />
  );
}
