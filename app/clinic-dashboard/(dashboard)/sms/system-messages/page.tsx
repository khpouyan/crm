// app/clinic-dashboard/(dashboard)/sms/system-messages/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { SystemMessagesOverviewClient } from "@/components/clinic-dashboard/sms/SystemMessagesOverviewClient";
import {
  DEFAULT_CLINIC_SYSTEM_CATEGORIES,
  type ClinicSystemCategoryCardData,
} from "@/components/clinic-dashboard/sms/clinic-sms-utils";
import type { CategoryVariableButton } from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function ClinicSystemMessagesPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [dbCategories, smsSetting] = await Promise.all([
    prisma.smsMessageCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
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

  const baseCategories =
    dbCategories.length > 0
      ? dbCategories.map((c) => ({
          key: c.key,
          title: c.title,
          description: c.description,
          buttons: Array.isArray(c.buttons)
            ? (c.buttons as unknown as CategoryVariableButton[])
            : [],
        }))
      : DEFAULT_CLINIC_SYSTEM_CATEGORIES;

  const categories: ClinicSystemCategoryCardData[] = baseCategories.map(
    (c, idx) => ({
      id: `sys-cat-${idx}`,
      key: c.key,
      title: c.title,
      description: c.description,
      isEnabled: enabledByCategory[c.key] ?? true,
      messagesCount: 1,
      buttons: c.buttons,
    })
  );

  return <SystemMessagesOverviewClient categories={categories} />;
}
