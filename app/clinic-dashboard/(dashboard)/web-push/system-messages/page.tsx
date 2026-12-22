import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { parseWebPushSettings } from "@/lib/domain/client-portal/web-push-config";
import { ClinicWebPushSystemMessagesClient } from "@/components/clinic-dashboard/web-push/system-messages-client";

export const dynamic = "force-dynamic";

export default async function ClinicWebPushSystemMessagesPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [clinic, categories, templates] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { clientPortalConfig: true },
    }),
    prisma.webPushCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.webPushTemplate.findMany({
      where: { OR: [{ clinicId: null }, { clinicId: ctx.clinicId }] },
      select: { categoryKey: true },
    }),
  ]);

  const wp = parseWebPushSettings(clinic?.clientPortalConfig);
  const enabledMap: Record<string, boolean> = {
    APPOINTMENT_BOOKED: wp.enabled && wp.appointmentBooked,
    APPOINTMENT_EDITED: wp.enabled && wp.appointmentUpdated,
    APPOINTMENT_RESCHEDULE: wp.enabled && wp.appointmentReschedule,
    APPOINTMENT_CANCELED: wp.enabled && wp.appointmentCanceled,
    APPOINTMENT_REMINDER: wp.enabled && wp.appointmentReminder,
    DISCOUNT_CODE: wp.enabled && wp.discountAndOffers,
    WALLET_INCREASED: wp.enabled && wp.walletTransactions,
    WALLET_DECREASED: wp.enabled && wp.walletTransactions,
  };

  const countMap = new Map<string, number>();
  for (const t of templates) {
    countMap.set(t.categoryKey, (countMap.get(t.categoryKey) || 0) + 1);
  }

  return (
    <ClinicWebPushSystemMessagesClient
      categories={categories.map((c) => ({
        key: c.key,
        title: c.title,
        description: c.description,
        isEnabled: enabledMap[c.key] ?? wp.enabled,
        templatesCount: countMap.get(c.key) ?? 0,
      }))}
    />
  );
}
