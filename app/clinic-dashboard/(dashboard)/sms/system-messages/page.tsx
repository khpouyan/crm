// app/clinic-dashboard/(dashboard)/sms/system-messages/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { SystemMessagesOverviewClient } from "@/components/clinic-dashboard/sms/system-messages-overview-client";
import type { ClinicSystemCategoryCardData } from "@/components/clinic-dashboard/sms/clinic-sms-utils";
import type { CategoryVariableButton } from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function ClinicSystemMessagesPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [dbCategories, dbTemplates, smsSetting] = await Promise.all([
    prisma.smsMessageCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.platformSmsTemplate.findMany({
      select: { id: true, eventCategory: true },
    }),
    prisma.clinicSmsSetting.findUnique({
      where: { clinicId: ctx.clinicId },
    }),
  ]);

  const enabledByCategory: Record<string, boolean> = {
    APPOINTMENT_BOOKED: smsSetting?.appointmentBooked ?? true,
    APPOINTMENT: smsSetting?.appointmentBooked ?? true,
    APPOINTMENT_EDITED: smsSetting?.appointmentEdited ?? false,
    APPOINTMENT_RESCHEDULE: smsSetting?.appointmentEdited ?? false,
    APPOINTMENT_CANCELED: smsSetting?.appointmentCanceled ?? true,
    APPOINTMENT_REMINDER: smsSetting?.appointmentReminder ?? false,
    SERVICE_REGISTERED: smsSetting?.serviceRegistered ?? false,
    BIRTHDAY: smsSetting?.birthdayGreeting ?? false,
    SURVEY: smsSetting?.surveySent ?? false,
    PAYMENT: smsSetting?.paymentReceived ?? false,
    FILE_REGISTERED: smsSetting?.fileRegistered ?? true,
    DISCOUNT_CODE: smsSetting?.discountCodeCreated ?? false,
    WALLET_DECREASED: smsSetting?.walletDecreased ?? false,
    WALLET_INCREASED: smsSetting?.walletIncreased ?? true,
  };

  const countByCategory = new Map<string, number>();
  for (const tpl of dbTemplates) {
    countByCategory.set(
      tpl.eventCategory,
      (countByCategory.get(tpl.eventCategory) || 0) + 1
    );
  }

  const categories: ClinicSystemCategoryCardData[] = dbCategories.map((c) => ({
    key: c.key,
    title: c.title,
    description: c.description,
    isEnabled: enabledByCategory[c.key] ?? true,
    messagesCount: countByCategory.get(c.key) || 0,
    buttons: Array.isArray(c.buttons)
      ? (c.buttons as unknown as CategoryVariableButton[])
      : [],
  }));

  return <SystemMessagesOverviewClient categories={categories} />;
}
