// components/admin-dashboard/clinic-profile/ClinicPlansTab.tsx
"use client";

import * as React from "react";
import { Sparkles, Plus, Save, Trash2, Check } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  DEFAULT_CLINIC_MODULES,
  type ClinicModuleKey,
  type ClinicModulesState,
  type CustomClinicPlanConfig,
} from "./types";

const MODULE_LABELS: { key: ClinicModuleKey; label: string }[] = [
  { key: "storage", label: "فضای ذخیره‌سازی ابری" },
  { key: "sms", label: "ماژول پیامک و OTP" },
  { key: "voiceAssistant", label: "دستیار صوتی AI" },
  { key: "socialAssistant", label: "دستیار شبکه‌های اجتماعی" },
  { key: "dataExport", label: "خروجی کامل داده‌ها" },
  { key: "commission", label: "کمیسیون و پرکیس" },
  { key: "callCenter", label: "کال‌سنتر و ویپ ابری" },
  { key: "smartFollowup", label: "پیگیری هوشمند درمان" },
];

const DEFAULT_TIERS: { tier: PlanTier; title: string }[] = [
  { tier: "FREE", title: "پلن رایگان" },
  { tier: "OFFICE", title: "پلن مطب" },
  { tier: "CLINIC", title: "پلن کلینیک" },
];

interface ClinicPlansTabProps {
  currentPlan: PlanTier;
  setCurrentPlan: (plan: PlanTier) => void;
  daysRemaining: number;
  smsBalance: number;
  addDays: string;
  setAddDays: (v: string) => void;
  addSmsCount: string;
  setAddSmsCount: (v: string) => void;
  customPlans: CustomClinicPlanConfig[];
  setCustomPlans: React.Dispatch<React.SetStateAction<CustomClinicPlanConfig[]>>;
  planDefaultModules: Partial<Record<PlanTier, Partial<ClinicModulesState>>>;
  setPlanDefaultModules: React.Dispatch<
    React.SetStateAction<Partial<Record<PlanTier, Partial<ClinicModulesState>>>>
  >;
  onApplyDefaultModulesToClinic: (mods: ClinicModulesState) => void;
  isSaving: boolean;
  onSavePlan: () => void;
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
  customPlans,
  setCustomPlans,
  planDefaultModules,
  setPlanDefaultModules,
  onApplyDefaultModulesToClinic,
  isSaving,
  onSavePlan,
}: ClinicPlansTabProps) {
  const [selectedDefaultTier, setSelectedDefaultTier] =
    React.useState<PlanTier>(currentPlan);

  const [newPlanName, setNewPlanName] = React.useState("");
  const [newPlanTier, setNewPlanTier] = React.useState<PlanTier>("CLINIC");
  const [newPlanDays, setNewPlanDays] = React.useState("30");
  const [newPlanPrice, setNewPlanPrice] = React.useState("0");
  const [newPlanModules, setNewPlanModules] = React.useState<ClinicModulesState>(
    { ...DEFAULT_CLINIC_MODULES }
  );

  const activeTierModules: ClinicModulesState = {
    ...DEFAULT_CLINIC_MODULES,
    ...(planDefaultModules[selectedDefaultTier] || {}),
  };

  function toggleDefaultTierModule(key: ClinicModuleKey) {
    const nextValue = !activeTierModules[key];
    setPlanDefaultModules((prev) => ({
      ...prev,
      [selectedDefaultTier]: {
        ...(prev[selectedDefaultTier] || {}),
        [key]: nextValue,
      },
    }));
  }

  function toggleNewPlanModule(key: ClinicModuleKey) {
    setNewPlanModules((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  function handleAddPlan() {
    const cleanName = newPlanName.trim();
    if (!cleanName) return;

    const days = Math.max(1, Number(newPlanDays) || 30);
    const price = Math.max(0, Number(newPlanPrice) || 0);

    const created: CustomClinicPlanConfig = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      tier: newPlanTier,
      days,
      price,
      defaultModules: { ...newPlanModules },
    };

    setCustomPlans((prev) => [created, ...prev]);
    setNewPlanName("");
    setNewPlanDays("30");
    setNewPlanPrice("0");
    setNewPlanModules({ ...DEFAULT_CLINIC_MODULES });
  }

  function handleRemovePlan(id: string) {
    setCustomPlans((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSelectCustomPlan(plan: CustomClinicPlanConfig) {
    setCurrentPlan(plan.tier);
    setAddDays(String(plan.days));
    onApplyDefaultModulesToClinic(plan.defaultModules);
  }

  return (
    <div className="space-y-6">
      <Card className="border-border/60 shadow-xs border-primary/20 bg-primary/5">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              اشتراک فعال، تمدید روز و شارژ پیامکی مرکز
            </CardTitle>
            <CardDescription className="text-xs">
              تغییر پلن فعال کلینیک، افزودن روز اشتراک و افزایش موجودی پیامک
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
              <div className="text-xs text-muted-foreground">پلن فعال مرکز</div>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold">
              ایجاد پلن جدید برای کلینیک‌ها
            </CardTitle>
            <CardDescription className="text-xs">
              نام پلن، مدت اعتبار (روز)، قیمت و ماژول‌های دیفالت فعال را مشخص کنید
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">نام پلن *</label>
                <Input
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  placeholder="مثلاً: کلینیک ویژه ۶ ماهه"
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">سطح پایه پلن</label>
                <div className="flex gap-1.5">
                  {DEFAULT_TIERS.map((t) => (
                    <Button
                      key={t.tier}
                      type="button"
                      size="sm"
                      variant={newPlanTier === t.tier ? "default" : "outline"}
                      className="text-xs flex-1 h-9"
                      onClick={() => setNewPlanTier(t.tier)}
                    >
                      {t.tier}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">مدت (روز)</label>
                <Input
                  type="number"
                  min={1}
                  dir="ltr"
                  value={newPlanDays}
                  onChange={(e) => setNewPlanDays(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">قیمت (تومان)</label>
                <Input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={newPlanPrice}
                  onChange={(e) => setNewPlanPrice(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="text-xs font-medium">
                ماژول‌های دیفالت فعال در این پلن
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-border/60 p-3 bg-muted/20">
                {MODULE_LABELS.map((mod) => (
                  <label
                    key={mod.key}
                    className="flex items-center gap-2 text-xs cursor-pointer select-none"
                  >
                    <Checkbox
                      checked={newPlanModules[mod.key]}
                      onCheckedChange={() => toggleNewPlanModule(mod.key)}
                    />
                    <span>{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
          <CardFooter className="border-t border-border/40 pt-4 flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={handleAddPlan}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              افزودن پلن به لیست
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold">
              تعیین ماژول‌های دیفالت برای پلن‌های پیش‌فرض
            </CardTitle>
            <CardDescription className="text-xs">
              پلن پیش‌فرض را انتخاب کنید و ماژول‌های فعال دیفالت آن را بچینید
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="flex gap-2">
              {DEFAULT_TIERS.map((item) => (
                <Button
                  key={item.tier}
                  type="button"
                  size="sm"
                  variant={selectedDefaultTier === item.tier ? "default" : "outline"}
                  className="text-xs flex-1"
                  onClick={() => setSelectedDefaultTier(item.tier)}
                >
                  {item.title}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-lg border border-border/60 p-3 bg-muted/20">
              {MODULE_LABELS.map((mod) => (
                <label
                  key={mod.key}
                  className="flex items-center gap-2 text-xs cursor-pointer select-none"
                >
                  <Checkbox
                    checked={activeTierModules[mod.key]}
                    onCheckedChange={() => toggleDefaultTierModule(mod.key)}
                  />
                  <span>{mod.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs gap-1.5"
                onClick={() => onApplyDefaultModulesToClinic(activeTierModules)}
              >
                <Check className="h-3.5 w-3.5" />
                اعمال این ماژول‌ها روی کلینیک فعلی
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {customPlans.length > 0 && (
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold">
              پلن‌های تعریف‌شده ({customPlans.length.toLocaleString("fa-IR")})
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
            {customPlans.map((plan) => {
              const enabledCount = Object.values(plan.defaultModules).filter(
                Boolean
              ).length;
              return (
                <div
                  key={plan.id}
                  className="rounded-xl border border-border/60 bg-muted/20 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{plan.name}</span>
                      <Badge variant="outline" className="text-[11px]">
                        {plan.tier}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      مدت: {plan.days.toLocaleString("fa-IR")} روز • قیمت:{" "}
                      {plan.price.toLocaleString("fa-IR")} تومان
                    </div>
                    <div className="text-[11px] text-primary">
                      {enabledCount.toLocaleString("fa-IR")} ماژول دیفالت فعال
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-xs h-7"
                      onClick={() => handleSelectCustomPlan(plan)}
                    >
                      اعمال روی مرکز
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-xs h-7 text-destructive"
                      onClick={() => handleRemovePlan(plan.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={isSaving}
          onClick={onSavePlan}
          className="gap-1.5 text-xs"
        >
          <Save className="h-3.5 w-3.5" />
          {isSaving ? "در حال ذخیره پلن‌ها..." : "ذخیره تغییرات پلن‌ها"}
        </Button>
      </div>
    </div>
  );
}
