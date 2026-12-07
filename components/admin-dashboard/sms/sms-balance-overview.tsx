// components/admin-dashboard/sms/SmsBalanceOverview.tsx
"use client";

import { PhoneCall, MessageSquare, Wallet, ShieldCheck, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TomanIcon } from "@/components/ui/toman-icon";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { KavenegarAccountSummary } from "./types";

interface SmsBalanceOverviewProps {
  account: KavenegarAccountSummary;
}

export function SmsBalanceOverview({ account }: SmsBalanceOverviewProps) {
  if (!account.connected && account.errorMessage) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" />
        <AlertTitle>عدم دریافت موجودی زنده کاوه‌نگار</AlertTitle>
        <AlertDescription className="text-xs">
          {account.errorMessage} — سایر بخش‌های مدیریت الگو، تعرفه، فال‌بک و وب‌هوک‌ها در دسترس هستند.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Wallet className="size-4 text-primary" />
              موجودی پنل کاوه‌نگار
            </CardTitle>
            <CardDescription className="text-xs">اعتبار لحظه‌ای حساب</CardDescription>
          </div>
          <Badge variant="outline" className="text-[11px] gap-1">
            <ShieldCheck className="size-3 text-emerald-500" />
            {account.accountType || "حساب فعال"}
          </Badge>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {account.remainCreditToman.toLocaleString("fa-IR")}
            </span>
            <TomanIcon className="size-4 text-muted-foreground" />
          </div>
          <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">
            معادل {account.remainCreditRial.toLocaleString("fa-IR")} ریال
          </p>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <MessageSquare className="size-4 text-blue-500" />
              پیامک متنی قابل ارسال
            </CardTitle>
            <CardDescription className="text-xs">
              با نرخ ۱٬۷۳۸ ریال + ۱۰٪ مالیات
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="text-2xl font-bold tabular-nums">
            {account.maxSmsPartsAvailable.toLocaleString("fa-IR")}{" "}
            <span className="text-xs font-normal text-muted-foreground">پیامک</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            ظرفیت هر پیام فارسی ۷۰ کاراکتر (۶ کاراکتر «لغو11»)
          </p>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <PhoneCall className="size-4 text-purple-500" />
              تماس صوتی قابل ارسال
            </CardTitle>
            <CardDescription className="text-xs">
              با نرخ ۲٬۵۰۰ ریال + ۱۰٪ مالیات
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="text-2xl font-bold tabular-nums">
            {account.maxVoiceCallsAvailable.toLocaleString("fa-IR")}{" "}
            <span className="text-xs font-normal text-muted-foreground">تماس</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            قابل استفاده برای ارسال اصلی یا فال‌بک صوتی
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
