// components/admin-dashboard/clinic-profile/ClinicModulesTab.tsx
"use client";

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
  FileSpreadsheet,
  Save,
  Layers,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import type { ClinicModuleKey, ClinicModulesState } from "./types";

interface ClinicModulesTabProps {
  modules: ClinicModulesState;
  setModules: React.Dispatch<React.SetStateAction<ClinicModulesState>>;
  smsBalance: number;
  isSaving: boolean;
  onSaveModules: () => void;
}

export function ClinicModulesTab({
  modules,
  setModules,
  smsBalance,
  isSaving,
  onSaveModules,
}: ClinicModulesTabProps) {
  function toggleModule(key: ClinicModuleKey) {
    setModules((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-cyan-500/10 text-cyan-600 flex items-center justify-center">
                <Layers className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.smartMultiBooking}
                onCheckedChange={() => toggleModule("smartMultiBooking")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              رزرو چندخدمتی هوشمند
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">
              {modules.smartMultiBooking
                ? "فعال (انتخاب چند خدمت + موتور زنجیره‌ای)"
                : "غیرفعال"}
            </div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              موتور چندخدمتی
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
                <HardDrive className="h-4 w-4" />
              </div>
              <Switch
                checked={modules.storage}
                onCheckedChange={() => toggleModule("storage")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              فضای ذخیره‌سازی ابری
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">فضای ابری کلینیک</div>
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
                checked={modules.sms}
                onCheckedChange={() => toggleModule("sms")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              ماژول پیامک و OTP
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">
              {smsBalance.toLocaleString("fa-IR")} پیامک مانده
            </div>
            <Progress value={80} className="h-1.5" />
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              تنظیمات پنل پیامک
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
                checked={modules.voiceAssistant}
                onCheckedChange={() => toggleModule("voiceAssistant")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              دستیار صوتی AI
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">
              {modules.voiceAssistant ? "فعال" : "غیرفعال"}
            </div>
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
                checked={modules.socialAssistant}
                onCheckedChange={() => toggleModule("socialAssistant")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              دستیار شبکه‌های اجتماعی
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">
              {modules.socialAssistant ? "فعال" : "غیرفعال"}
            </div>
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
                checked={modules.dataExport}
                onCheckedChange={() => toggleModule("dataExport")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              خروجی کامل داده‌ها
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">خروجی اکسل و JSON</div>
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
                checked={modules.commission}
                onCheckedChange={() => toggleModule("commission")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              کمیسیون و پرکیس
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">کمیسیون و پرکیس</div>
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
                checked={modules.callCenter}
                onCheckedChange={() => toggleModule("callCenter")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              کال‌سنتر و ویپ ابری
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">
              {modules.callCenter ? "فعال" : "غیرفعال"}
            </div>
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
                checked={modules.smartFollowup}
                onCheckedChange={() => toggleModule("smartFollowup")}
              />
            </div>
            <CardTitle className="text-sm font-semibold mt-2">
              پیگیری هوشمند درمان
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2">
            <div className="text-xs font-medium">پیام‌های مراقبتی</div>
          </CardContent>
          <CardFooter className="p-3 pt-0">
            <Button variant="outline" size="sm" className="w-full text-xs h-7 gap-1">
              <Sliders className="h-3 w-3" />
              تقویم سناریو
            </Button>
          </CardFooter>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={isSaving}
          onClick={onSaveModules}
          className="gap-1.5 text-xs"
        >
          <Save className="h-3.5 w-3.5" />
          {isSaving ? "در حال ذخیره ماژول‌ها..." : "ذخیره تغییرات ماژول‌ها"}
        </Button>
      </div>
    </div>
  );
}
