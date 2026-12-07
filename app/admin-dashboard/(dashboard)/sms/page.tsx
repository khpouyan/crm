// app/admin-dashboard/(dashboard)/sms/page.tsx
import Link from "next/link";
import { Layers } from "lucide-react";
import { getAccountInfo } from "@/lib/integrations/kavenegar/kavenegar-account";
import { SmsBalanceOverview } from "@/components/admin-dashboard/sms/sms-balance-overview";
import { Button } from "@/components/ui/button";
import {
  KAVENEGAR_SMS_COST_WITH_TAX,
  KAVENEGAR_VOICE_COST_WITH_TAX,
  type KavenegarAccountSummary,
} from "@/components/admin-dashboard/sms/types";

export const dynamic = "force-dynamic";

export default async function AdminSmsBalancePage() {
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

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            موجودی و اعتبار سامانه پیامکی کاوه‌نگار
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            نمایش شارژ حساب و ظرفیت ارسال پیامک متنی و تماس صوتی (جدا از مدیریت الگوها)
          </p>
        </div>

        <Button render={<Link href="/admin-dashboard/sms/templates" />} nativeButton={false} size="sm" className="gap-1.5 text-xs">
          <Layers className="size-4" />
          مدیریت الگوها و ارسال به کاوه‌نگار
        </Button>
      </div>

      <SmsBalanceOverview account={accountSummary} />
    </div>
  );
}
