// components/admin-dashboard/sms/SmsPricingAndPackages.tsx
"use client";

import * as React from "react";
import { Calculator, PackagePlus, TrendingUp, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type {
  AdminSmsFinancialStats,
  AdminSmsSettingsData,
  SmsPackageItem,
} from "./types";

interface SmsPricingAndPackagesProps {
  settings: AdminSmsSettingsData;
  packages: SmsPackageItem[];
  financials: AdminSmsFinancialStats;
  onSavePricing: (next: {
    clinicSmsUnitPriceRial: number;
    clinicVoicePriceRial: number;
  }) => Promise<void>;
  onCreatePackage: (pkg: {
    title: string;
    description: string;
    smsCount: number;
    voiceCallCount: number;
    priceRial: number;
  }) => Promise<void>;
  isSaving: boolean;
}

export function SmsPricingAndPackages({
  settings,
  packages,
  financials,
  onSavePricing,
  onCreatePackage,
  isSaving,
}: SmsPricingAndPackagesProps) {
  const [smsPrice, setSmsPrice] = React.useState(
    String(settings.clinicSmsUnitPriceRial)
  );
  const [voicePrice, setVoicePrice] = React.useState(
    String(settings.clinicVoicePriceRial)
  );

  const [pkgTitle, setPkgTitle] = React.useState("");
  const [pkgDesc, setPkgDesc] = React.useState("");
  const [pkgSmsCount, setPkgSmsCount] = React.useState("1000");
  const [pkgVoiceCount, setPkgVoiceCount] = React.useState("0");
  const [pkgPriceRial, setPkgPriceRial] = React.useState("3000000");

  React.useEffect(() => {
    setSmsPrice(String(settings.clinicSmsUnitPriceRial));
    setVoicePrice(String(settings.clinicVoicePriceRial));
  }, [settings.clinicSmsUnitPriceRial, settings.clinicVoicePriceRial]);

  async function handlePricingSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSavePricing({
      clinicSmsUnitPriceRial: Math.max(0, Number(smsPrice) || 0),
      clinicVoicePriceRial: Math.max(0, Number(voicePrice) || 0),
    });
  }

  async function handlePackageSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pkgTitle.trim()) return;
    await onCreatePackage({
      title: pkgTitle.trim(),
      description: pkgDesc.trim(),
      smsCount: Math.max(0, Number(pkgSmsCount) || 0),
      voiceCallCount: Math.max(0, Number(pkgVoiceCount) || 0),
      priceRial: Math.max(0, Number(pkgPriceRial) || 0),
    });
    setPkgTitle("");
    setPkgDesc("");
  }

  const isProfitPositive = financials.netProfitRial >= 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              درآمد کل فروش پکیج به کلینیک‌ها
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tabular-nums">
              {financials.totalPackageRevenueRial.toLocaleString("fa-IR")}{" "}
              <span className="text-xs font-normal text-muted-foreground">ریال</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              هزینه واقعی کاوه‌نگار (+۱۰٪ مالیات)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {Math.round(financials.totalKavenegarCostRial).toLocaleString("fa-IR")}{" "}
              <span className="text-xs font-normal text-muted-foreground">ریال</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              شامل {financials.platformOtpSmsCount.toLocaleString("fa-IR")} پیامک OTP رایگان برای کلینیک‌ها
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              حجم کل ارسال (متنی / صوتی)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tabular-nums">
              {financials.totalSmsSent.toLocaleString("fa-IR")} /{" "}
              {financials.totalVoiceSent.toLocaleString("fa-IR")}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              پیامک متنی / تماس صوتی
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground flex items-center gap-1">
              <TrendingUp className="size-3.5 text-primary" />
              سود / زیان خالص ادمین
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={`text-xl font-bold tabular-nums ${
                isProfitPositive
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-destructive"
              }`}
            >
              {Math.round(financials.netProfitRial).toLocaleString("fa-IR")}{" "}
              <span className="text-xs font-normal text-muted-foreground">ریال</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Calculator className="size-4 text-primary" />
              تعرفه فروش پیامک و صوت به کلینیک‌ها
            </CardTitle>
            <CardDescription className="text-xs">
              نرخ پایه کاوه‌نگار: پیامک ۱٬۷۳۸ ریال و صوت ۲٬۵۰۰ ریال (هر دو با ۱۰٪ مالیات). هزینه OTP ادمین بر عهده سیستم است.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handlePricingSubmit}>
            <CardContent className="space-y-3 pt-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">
                  تعرفه هر پیامک متنی برای کلینیک (ریال)
                </label>
                <Input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={smsPrice}
                  onChange={(e) => setSmsPrice(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">
                  تعرفه هر تماس صوتی برای کلینیک (ریال)
                </label>
                <Input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={voicePrice}
                  onChange={(e) => setVoicePrice(e.target.value)}
                  className="text-xs"
                />
              </div>
            </CardContent>
            <CardFooter className="border-t border-border/40 pt-3 flex justify-end">
              <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5 text-xs">
                <Save className="size-3.5" />
                ذخیره تعرفه‌ها
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <PackagePlus className="size-4 text-primary" />
              ایجاد پکیج شارژ برای کلینیک‌ها
            </CardTitle>
            <CardDescription className="text-xs">
              بسته‌های ترکیبی پیامک متنی و تماس صوتی تعریف کنید
            </CardDescription>
          </CardHeader>
          <form onSubmit={handlePackageSubmit}>
            <CardContent className="space-y-3 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">عنوان پکیج *</label>
                  <Input
                    required
                    value={pkgTitle}
                    onChange={(e) => setPkgTitle(e.target.value)}
                    placeholder="مثلاً: بسته طلایی ۱۰۰۰تایی"
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">قیمت فروش (ریال) *</label>
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    required
                    value={pkgPriceRial}
                    onChange={(e) => setPkgPriceRial(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">تعداد پیامک متنی</label>
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={pkgSmsCount}
                    onChange={(e) => setPkgSmsCount(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">تعداد تماس صوتی</label>
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={pkgVoiceCount}
                    onChange={(e) => setPkgVoiceCount(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">توضیحات</label>
                <Input
                  value={pkgDesc}
                  onChange={(e) => setPkgDesc(e.target.value)}
                  placeholder="توضیح کوتاه پکیج..."
                  className="text-xs"
                />
              </div>
            </CardContent>
            <CardFooter className="border-t border-border/40 pt-3 flex justify-end">
              <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5 text-xs">
                <PackagePlus className="size-3.5" />
                افزودن پکیج
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base font-semibold">
            پکیج‌های فعال ({packages.length.toLocaleString("fa-IR")})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          {packages.length === 0 ? (
            <div className="col-span-full text-xs text-muted-foreground py-6 text-center">
              هنوز پکیجی ساخته نشده است.
            </div>
          ) : (
            packages.map((pkg) => (
              <div
                key={pkg.id}
                className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{pkg.title}</span>
                  <Badge variant="outline" className="text-[11px]">
                    {pkg.ordersCount.toLocaleString("fa-IR")} خرید
                  </Badge>
                </div>
                {pkg.description && (
                  <p className="text-xs text-muted-foreground">{pkg.description}</p>
                )}
                <div className="text-xs text-muted-foreground">
                  پیامک: <strong className="text-foreground">{pkg.smsCount.toLocaleString("fa-IR")}</strong> •
                  صوتی: <strong className="text-foreground">{pkg.voiceCallCount.toLocaleString("fa-IR")}</strong>
                </div>
                <div className="text-xs font-bold text-primary pt-1">
                  {pkg.priceRial.toLocaleString("fa-IR")} ریال
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
