import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import {
  ClinicBulkWebPushClient,
  type BulkWebPushCampaignRow,
} from "@/components/clinic-dashboard/web-push/bulk-messages-client";
import type { BulkTargetFilters } from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export const dynamic = "force-dynamic";

function normalizeFilters(raw: unknown): BulkTargetFilters {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { mode: "ALL" };
  }
  const obj = raw as Record<string, unknown>;
  const mode =
    obj.mode === "SERVICE" || obj.mode === "SELECTED_CLIENTS"
      ? obj.mode
      : "ALL";
  return {
    mode,
    serviceId: typeof obj.serviceId === "string" ? obj.serviceId : null,
    subServiceId:
      typeof obj.subServiceId === "string" ? obj.subServiceId : null,
    clientIds: Array.isArray(obj.clientIds)
      ? obj.clientIds.filter((x): x is string => typeof x === "string")
      : [],
  };
}

export default async function ClinicBulkWebPushPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const [rows, approvedTemplates, services, clients] = await Promise.all([
    prisma.bulkWebPushCampaign.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.webPushTemplate.findMany({
      where: {
        categoryKey: "BULK_MESSAGE",
        approvalStatus: "Approved",
        isActive: true,
        OR: [{ clinicId: null }, { clinicId: ctx.clinicId }],
      },
      select: { id: true, title: true, body: true },
    }),
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        title: true,
        subServices: { select: { id: true, title: true } },
      },
      orderBy: { title: "asc" },
    }),
    prisma.client.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        fullName: true,
        user: { select: { fullName: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
  ]);

  const serviceTitleMap = new Map(services.map((s) => [s.id, s.title]));
  const subServiceTitleMap = new Map<string, string>();
  for (const s of services) {
    for (const ss of s.subServices) {
      subServiceTitleMap.set(ss.id, ss.title);
    }
  }

  const campaigns: BulkWebPushCampaignRow[] = rows.map((r) => {
    const f = normalizeFilters(r.targetFilters);
    let audienceLabel = "همه مراجعین کلینیک";
    if (f.mode === "SERVICE" && f.serviceId) {
      const sTitle = serviceTitleMap.get(f.serviceId) || "سرویس منتخب";
      const ssTitle = f.subServiceId
        ? subServiceTitleMap.get(f.subServiceId)
        : null;
      audienceLabel = ssTitle
        ? `مراجعین ${sTitle} ← ${ssTitle}`
        : `مراجعین سرویس ${sTitle}`;
    } else if (f.mode === "SELECTED_CLIENTS") {
      audienceLabel = `${(f.clientIds?.length ?? 0).toLocaleString("fa-IR")} مراجع منتخب`;
    }

    return {
      id: r.id,
      title: r.title,
      messageBody: r.messageBody,
      targetUrl: r.targetUrl,
      scheduledFor: r.scheduledFor ? r.scheduledFor.toISOString() : null,
      audienceLabel,
      status: r.status,
      sentCount: r.sentCount,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return (
    <ClinicBulkWebPushClient
      approvedTemplates={approvedTemplates}
      campaigns={campaigns}
      services={services}
      clients={clients.map((c) => ({
        id: c.id,
        name: c.fullName || c.user.fullName || "مراجع بدون نام",
        phone: c.user.phone.startsWith("NO_PHONE_") ? "" : c.user.phone,
      }))}
    />
  );
}
