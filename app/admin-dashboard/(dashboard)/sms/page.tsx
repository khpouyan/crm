// app/admin-dashboard/(dashboard)/sms/page.tsx
import { prisma } from "@/lib/prisma";
import { getAccountInfo } from "@/lib/kavenegar/kavenegar-account";
import { SmsAdminDashboard } from "@/components/admin-dashboard/sms/SmsAdminDashboard";
import {
  DEFAULT_ADMIN_SMS_TEMPLATES,
  KAVENEGAR_SMS_COST_WITH_TAX,
  KAVENEGAR_VOICE_COST_WITH_TAX,
  type AdminSmsTemplateItem,
  type KavenegarAccountSummary,
  type SmsApprovalStatus,
  type KavenegarTokenSlot,
} from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function AdminSmsPage() {
  let accountSummary: KavenegarAccountSummary = {
    connected: false,
    errorMessage: null,
    remainCreditRial: 0,
    remainCreditToman: 0,
    accountType: "نامشخص",
    maxSmsPartsAvailable: 0,
    maxVoiceCallsAvailable: 0,
  };

  try {
    const info = await getAccountInfo();
    const remainRial = Number(info.entries?.remaincredit) || 0;
    accountSummary = {
      connected: true,
      remainCreditRial: remainRial,
      remainCreditToman: Math.floor(remainRial / 10),
      accountType:
        info.entries?.type === "master"
          ? "حساب اصلی (Master)"
          : info.entries?.type || "فعال",
      expireDateUnix: info.entries?.expiredate,
      maxSmsPartsAvailable: Math.floor(remainRial / KAVENEGAR_SMS_COST_WITH_TAX),
      maxVoiceCallsAvailable: Math.floor(
        remainRial / KAVENEGAR_VOICE_COST_WITH_TAX
      ),
    };
  } catch (err: unknown) {
    accountSummary.errorMessage =
      err instanceof Error ? err.message : "خطا در دریافت موجودی کاوه‌نگار";
  }

  const [settingsRow, dbTemplates, dbPackages, dbWebhooks, smsLogs, packageOrders] =
    await Promise.all([
      prisma.adminSmsSetting.findFirst(),
      prisma.platformSmsTemplate.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.smsPackage.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        include: { _count: { select: { orders: true } } },
      }),
      prisma.smsWebhookEndpoint.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.smsLog.findMany({
        select: { partsCount: true, type: true },
      }),
      prisma.clinicSmsPackageOrder.findMany({
        select: { salePriceRial: true },
      }),
    ]);

  const templates: AdminSmsTemplateItem[] =
    dbTemplates.length > 0
      ? dbTemplates.map((t) => ({
          id: t.id,
          key: t.key,
          title: t.title,
          templateName: t.templateName,
          eventCategory: t.eventCategory,
          sourceType: t.sourceType === 1 ? 1 : 0,
          sendMethod: t.sendMethod === 2 ? 2 : 1,
          fallBackMethod: [0, 1, 2, 3].includes(t.fallBackMethod)
            ? (t.fallBackMethod as 0 | 1 | 2 | 3)
            : 0,
          approvalStatus: t.approvalStatus as SmsApprovalStatus,
          patternText: t.patternText,
          tokenMapping:
            t.tokenMapping && typeof t.tokenMapping === "object"
              ? (t.tokenMapping as Partial<Record<KavenegarTokenSlot, string>>)
              : {},
          isActive: t.isActive,
        }))
      : DEFAULT_ADMIN_SMS_TEMPLATES;

  let totalSmsSent = 0;
  let totalVoiceSent = 0;
  let platformOtpSmsCount = 0;

  for (const log of smsLogs) {
    const count = Math.max(1, Number(log.partsCount) || 1);
    const upperType = (log.type || "").toUpperCase();
    if (upperType.includes("VOICE") || upperType.includes("CALL")) {
      totalVoiceSent += count;
    } else {
      totalSmsSent += count;
      if (upperType.includes("OTP")) {
        platformOtpSmsCount += count;
      }
    }
  }

  const totalKavenegarCostRial =
    totalSmsSent * KAVENEGAR_SMS_COST_WITH_TAX +
    totalVoiceSent * KAVENEGAR_VOICE_COST_WITH_TAX;

  const totalPackageRevenueRial = packageOrders.reduce(
    (sum, ord) => sum + (Number(ord.salePriceRial) || 0),
    0
  );

  const netProfitRial = totalPackageRevenueRial - totalKavenegarCostRial;

  return (
    <SmsAdminDashboard
      account={accountSummary}
      initialTemplates={templates}
      initialPackages={dbPackages.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description || "",
        smsCount: p.smsCount,
        voiceCallCount: p.voiceCallCount,
        priceRial: p.priceRial,
        isActive: p.isActive,
        ordersCount: p._count.orders,
      }))}
      initialWebhooks={dbWebhooks.map((w) => ({
        id: w.id,
        title: w.title,
        eventType: w.eventType,
        url: w.url,
        isActive: w.isActive,
        notes: w.notes || "",
      }))}
      initialSettings={{
        defaultSourceType: settingsRow?.defaultSourceType === 1 ? 1 : 0,
        defaultFallBackMethod: [0, 1, 2, 3].includes(
          settingsRow?.defaultFallBackMethod ?? 0
        )
          ? ((settingsRow?.defaultFallBackMethod ?? 0) as 0 | 1 | 2 | 3)
          : 0,
        clinicSmsUnitPriceRial: settingsRow?.clinicSmsUnitPriceRial ?? 2500,
        clinicVoicePriceRial: settingsRow?.clinicVoicePriceRial ?? 3500,
        webhookSecret: settingsRow?.webhookSecret || "",
      }}
      financials={{
        totalSmsSent,
        totalVoiceSent,
        platformOtpSmsCount,
        platformOtpVoiceCount: 0,
        totalPackageRevenueRial,
        kavenegarSmsUnitCostRial: KAVENEGAR_SMS_COST_WITH_TAX,
        kavenegarVoiceUnitCostRial: KAVENEGAR_VOICE_COST_WITH_TAX,
        totalKavenegarCostRial,
        netProfitRial,
      }}
    />
  );
}
