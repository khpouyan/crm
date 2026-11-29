// app/admin-dashboard/(dashboard)/sms/categories/page.tsx
import { prisma } from "@/lib/prisma";
import { SmsCategoryManager } from "@/components/admin-dashboard/sms/SmsCategoryManager";
import {
  DEFAULT_SMS_CATEGORIES,
  type CategoryVariableButton,
  type SmsMessageCategoryItem,
} from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function AdminSmsCategoriesPage() {
  const dbCategories = await prisma.smsMessageCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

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

  return <SmsCategoryManager initialCategories={categories} />;
}
