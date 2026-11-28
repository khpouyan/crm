// components/admin-dashboard/clinic-profile/ClinicPlansTab.tsx
"use client";

import * as React from "react";
import {
  HardDrive,
  MessageSquare,
  Mic,
  Bot,
  Database,
  Calculator,
  Headphones,
  BellRing,
  Sliders,
  Sparkles,
  FileSpreadsheet,
} from "lucide-react";
import type { PlanTier } from "@prisma/client";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";

interface ClinicPlansTabProps {
  currentPlan: PlanTier;
  setCurrentPlan: (plan: PlanTier) => void;
  daysRemaining: number;
  smsBalance: number;
  addDays: string;
  setAddDays: (v: string) => void;
  addSmsCount: string;
  setAddSmsCount: (v: string) => void;
  onSave: () => void;
}

export function ClinicPlansTab({
  currentPlan,
  setCurrentPlan,
  daysRemaining,
  smsBalance,
  addDays,
  setAddDays,
  addSmsCount,
  setAddSmsCount,
  onSave,
}: ClinicPlansTabProps) {
  const [modules, setModules] = React.useState({
    storage: { enabled: true, usage: "فضای ابری کلینیک" },
    sms: { enabled: true, usage: `${smsBalance.toLocaleString("fa-IR")} پیامک مانده` },
    voiceAssistant: { enabled: false, usage: "دستیار صوتی" },
    socialAssistant: { enabled: false, usage: "شبکه‌های اجتماعی" },
    dataExport: { enabled: true, usage: "خروجی اکسل و JSON" },
    commission: { enabled: true, usage: "کمیسیون و پرکیس" },
    callCenter: { enabled: false, usage: "کال‌سنتر" },
    smartFollowup: { enabled: true, usage: "پیام‌های مراقبتی" },
  });

  const toggleModule = (key: keyof typeof modules) => {
    setModules((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }));
  };

  return (
    <div className="space-y-6">
      <Card className="border-border/60 shadow-xs border-primary/20 bg-primary/5">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              اشتراک، تمدید و شارژ بسته پیامکی مرکز
            </CardTitle>
            <CardDescription className="text-xs">
              تعیین پلن فعال، افزودن روز اشتراک و شارژ تعداد پیامک کلینیک
            </CardDescription>
          </div>
          <Badge className="bg-primary text-primary-foreground text-xs px-3 py-1">
            {currentPlan}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="p-3 rounded-lg bg-background border border-border/60">
              <div className="text-xs text-muted-foreground">
                روزهای فعال باقیمانده
              </div>
              <div className="text-2xl font-bold mt-1 text-foreground">
                {daysRemaining.toLocaleString("fa-IR")} روز
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="number"
                  value={addDays}
                  onChange={(e) => setAddDays(e.target.value)}
                  className="h-8 text-xs"
                  dir="ltr"
                />
                <span className="text-[11px] text-muted-foreground">
                  افزودن روز
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-background border border-border/60">
              <div className="text-xs text-muted-foreground">
                شارژ فعلی پیامک (تعداد پیامک)
              </div>
              <div className="text-2xl font-bold mt-1 text-foreground">
                {smsBalance.toLocaleString("fa-IR")}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="number"
                  value={addSmsCount}
                  onChange={(e) => setAddSmsCount(e.target.value)}
                  className="h-8 text-xs"
                  dir="ltr"
                />
                <span className="text-[11px] text-muted-foreground">
                  افزودن پیامک
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-background border border-border/60 flex flex-col justify-between">
              <div className="text-xs text-muted-foreground">تغییر پلن</div>
              <div className="flex gap-1.5 mt-2">
                <Button
                  type="button"
                  size="sm"
                  variant={currentPlan === "CLINIC" ? "default" : "outline"}
                  className="text-xs flex-1 h-8"
                  onClick={() => setCurrentPlan("CLINIC")}
                >
                  کلینیک
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={currentPlan === "OFFICE" ? "default" : "outline"}
                  className="text-xs flex-1 h-8"
                  onClick={() => setCurrentPlan("OFFICE")}
                >
                  مطب
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={currentPlan === "FREE" ? "default" : "outline"}
                  className="text-xs flex-1 h-8"
                  onClick={() => setCurrentPlan("FREE")}
                >
                  رایگان
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
                <HardDrive className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.storage.enabled}
                onCheckedChange={() => toggleModule("storage")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              فضای ذخیره‌سازی ابری
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.storage.usage}</div>
            <Progress value={65} className="h-1.5" />
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              مدیریت سهمیه
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <MessageSquare className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.sms.enabled}
                onCheckedChange={() => toggleModule("sms")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              ماژول پیامک و OTP
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.sms.usage}</div>
            <Progress value={80} className="h-1.5" />
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSave}
              className="w-full text-xs h-7 gap-1"
            >
              <Sliders className="h-3 w-3" />
              ثبت شارژ پیامک
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Mic className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.voiceAssistant.enabled}
                onCheckedChange={() => toggleModule("voiceAssistant")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              دستیار صوتی AI
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.voiceAssistant.usage}</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              تنظیمات صدا
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-pink-500/10 text-pink-600 flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.socialAssistant.enabled}
                onCheckedChange={() => toggleModule("socialAssistant")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              دستیار شبکه‌های اجتماعی
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.socialAssistant.usage}</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              سناریوی ربات
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Database className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.dataExport.enabled}
                onCheckedChange={() => toggleModule("dataExport")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              خروجی کامل داده‌ها
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.dataExport.usage}</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <FileSpreadsheet className="h-3 w-3" />
              تنظیم خروجی
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-teal-500/10 text-teal-600 flex items-center justify-center">
                <Calculator className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.commission.enabled}
                onCheckedChange={() => toggleModule("commission")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              کمیسیون و پرکیس
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.commission.usage}</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              فرمول درصدها
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                <Headphones className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.callCenter.enabled}
                onCheckedChange={() => toggleModule("callCenter")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              کال‌سنتر و ویپ ابری
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.callCenter.usage}</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              تنظیمات سانترال
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-orange-500/10 text-orange-600 flex items-center justify-center">
                <BellRing className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.smartFollowup.enabled}
                onCheckedChange={() => toggleModule("smartFollowup")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              پیگیری هوشمند درمان
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">{modules.smartFollowup.usage}</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              تقویم سناریو
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
