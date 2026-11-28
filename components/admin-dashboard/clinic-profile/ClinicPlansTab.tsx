// components/admin-dashboard/clinic-profile/ClinicPlansTab.tsx
"use client";

import * as React from "react";
import { Sparkles, Save, Check, Users, Layers } from "lucide-react";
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
import type { AvailableSystemPlan } from "./types";

interface ClinicPlansTabProps {
  selectedPlanId: string | null;
  setSelectedPlanId: (id: string | null) => void;
  availablePlans?: AvailableSystemPlan[];
  daysRemaining?: number;
  smsBalance?: number;
  addDays: string;
  setAddDays: (v: string) => void;
  addSmsCount: string;
  setAddSmsCount: (v: string) => void;
  maxStaffInput: string;
  setMaxStaffInput: (v: string) => void;
  currentStaffCount?: number;
  effectiveMaxStaff?: number;
  isSaving: boolean;
  onSavePlan: () => void;
}

export function ClinicPlansTab({
  selectedPlanId,
  setSelectedPlanId,
  availablePlans = [],
  daysRemaining = 0,
  smsBalance = 0,
  addDays,
  setAddDays,
  addSmsCount,
  setAddSmsCount,
  maxStaffInput,
  setMaxStaffInput,
  currentStaffCount = 0,
  effectiveMaxStaff = 5,
  isSaving,
  onSavePlan,
}: ClinicPlansTabProps) {
  const safePlans = Array.isArray(availablePlans) ? availablePlans : [];
  const activePlan = safePlans.find((p) => p.id === selectedPlanId) || null;
  const safeDaysRemaining = Number(daysRemaining) || 0;
  const safeSmsBalance = Number(smsBalance) || 0;
  const safeCurrentStaff = Number(currentStaffCount) || 0;
  const safeEffectiveMaxStaff = Number(effectiveMaxStaff) || 5;

  function handleSelectPlan(plan: AvailableSystemPlan) {
    setSelectedPlanId(plan.id);
    setAddDays(String(plan.durationDays));
    if (!maxStaffInput) {
      setMaxStaffInput(String(plan.maxStaff));
    }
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
              افزودن روز اشتراک، شارژ پیامک و تنظیم سقف پرسنل مجاز این مرکز
            </CardDescription>
          </div>
          <Badge className="bg-primary text-primary-foreground text-xs px-3 py-1">
            {activePlan ? activePlan.name : "بدون پلن فعال"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="p-3 rounded-lg bg-background border border-border/60">
              <div className="text-xs text-muted-foreground">
                روزهای فعال باقیمانده
              </div>
              <div className="text-2xl font-bold mt-1 text-foreground">
                {safeDaysRemaining.toLocaleString("fa-IR")} روز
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
                {safeSmsBalance.toLocaleString("fa-IR")}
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

            <div className="p-3 rounded-lg bg-background border border-border/60">
              <div className="text-xs text-muted-foreground flex items-center justify-between">
                <span>تعداد پرسنل مجاز کلینیک</span>
                <Users className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="text-2xl font-bold mt-1 text-foreground">
                {safeCurrentStaff.toLocaleString("fa-IR")} /{" "}
                {safeEffectiveMaxStaff.toLocaleString("fa-IR")} نفر
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  value={maxStaffInput}
                  onChange={(e) => setMaxStaffInput(e.target.value)}
                  placeholder="پیش‌فرض پلن"
                  className="h-8 text-xs"
                  dir="ltr"
                />
                <span className="text-[11px] text-muted-foreground">
                  سقف اختصاصی
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            انتخاب و مدیریت پلن کلینیک (پلن‌های ساخته‌شده در سیستم)
          </CardTitle>
          <CardDescription className="text-xs">
            با انتخاب هر پلن و زدن دکمه ذخیره، پلن و ماژول‌های متصل به آن روی این کلینیک اعمال می‌شوند
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {safePlans.length === 0 ? (
            <div className="text-xs text-muted-foreground py-8 text-center">
              هنوز پلنی در بخش «پلن‌ها و ماژول‌ها» ساخته نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {safePlans.map((plan) => {
                const isSelected = selectedPlanId === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border/60 bg-muted/20"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{plan.name}</span>
                        {isSelected && (
                          <Badge className="text-[11px]">انتخاب‌شده</Badge>
                        )}
                      </div>

                      {plan.description && (
                        <p className="text-xs text-muted-foreground">
                          {plan.description}
                        </p>
                      )}

                      <div className="text-xs text-muted-foreground">
                        مدت:{" "}
                        <strong className="text-foreground">
                          {(Number(plan.durationDays) || 0).toLocaleString("fa-IR")}
                        </strong>{" "}
                        روز • قیمت:{" "}
                        <strong className="text-foreground">
                          {(Number(plan.price) || 0).toLocaleString("fa-IR")}
                        </strong>{" "}
                        • سقف پرسنل:{" "}
                        <strong className="text-foreground">
                          {(Number(plan.maxStaff) || 0).toLocaleString("fa-IR")}
                        </strong>{" "}
                        نفر
                      </div>

                      {plan.moduleTitles?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {plan.moduleTitles.map((title) => (
                            <Badge
                              key={title}
                              variant="outline"
                              className="text-[10px] font-normal"
                            >
                              {title}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end border-t pt-2.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={isSelected ? "default" : "outline"}
                        className="text-xs h-8 gap-1.5 w-full"
                        onClick={() => handleSelectPlan(plan)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isSelected ? "پلن انتخاب‌شده" : "انتخاب این پلن"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t border-border/40 pt-4 flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={onSavePlan}
            className="gap-1.5 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? "در حال ذخیره پلن..." : "ذخیره تغییرات پلن"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
