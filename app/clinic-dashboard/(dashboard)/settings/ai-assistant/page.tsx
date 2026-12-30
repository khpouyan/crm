// app/clinic-dashboard/(dashboard)/settings/ai-assistant/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import {
  getDomainPackCatalog,
  parseClinicAiConfig,
} from "@/lib/ai/domain-packs";
import { AiAssistantSettingsClient } from "@/components/clinic-dashboard/settings/ai-assistant-settings-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "تنظیمات دستیار هوشمند و بهینه‌سازی توکن | پنل کلینیک",
};

export default async function ClinicAiAssistantSettingsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  const canManage =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "management.settings");

  if (!canManage) {
    redirect("/clinic-dashboard");
  }

  const clinicRow = await prisma.clinic.findUnique({
    where: { id: ctx.clinicId },
    select: { aiConfig: true },
  });

  const initialConfig = parseClinicAiConfig(clinicRow?.aiConfig);
  const catalog = getDomainPackCatalog();

  return (
    <AiAssistantSettingsClient
      clinicName={ctx.clinic.name}
      initialConfig={initialConfig}
      catalog={catalog}
    />
  );
}
