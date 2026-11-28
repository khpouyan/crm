// components/admin-dashboard/clinic-profile/ClinicPlansTab.tsx
"use client";

import * as React from "react";
import { Sparkles, Save, Check, Users, Layers, CalendarRange } from "lucide-react";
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
import { DatePicker } from "@/components/ui/date-picker";
import type { AvailableSystemPlan } from "./types";

interface ClinicPlansTabProps {
  selectedPlanId: string | null;
  setSelectedPlanId: (id: string | null) => void;
  availablePlans?: AvailableSystemPlan[];
  startDate: Date | null;
  setStartDate: (d: Date | null) => void;
  endDate: Date | null;
  setEndDate: (d: Date | null) => void;
  maxStaffInput: string;
  setMaxStaffInput: (v: string) => void;
  activeStaffCount?: number;
  effectiveMaxStaff?: number;
  isSaving: boolean;
  onSavePlan: () => void;
}

const DEFAULT_START_MONTH = new Date(2020, 2, 1);
const DEFAULT_END_MONTH = new Date(2035, 2, 19);

export function ClinicPlansTab({
  selectedPlanId,
  setSelectedPlanId,
  availablePlans = [],
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  maxStaffInput,
  setMaxStaffInput,
  activeStaffCount = 0,
  effectiveMaxStaff = 5,
  isSaving,
  onSavePlan,
}: ClinicPlansTabProps) {
  const safePlans = Array.isArray(availablePlans) ? availablePlans : [];
  const activePlan = safePlans.find((p) => p.id === selectedPlanId) || null;
  const safeActiveStaff = Number(activeStaffCount) || 0;
  const safeEffectiveMaxStaff = Number(effectiveMaxStaff) || 5;

  const computedDaysRemaining = React.useMemo(() => {
    if (!endDate) return 0;
    const diffMs = endDate.getTime() - Date.now();
    return Math.max(0, Math.ceil(diffMs / 86400000));
  }, [endDate]);

  function handleSelectPlan(plan: AvailableSystemPlan) {
    setSelectedPlanId(plan.id);
    const baseStart = startDate || new Date();
    const nextEnd = new Date(
      baseStart.getTime() + Math.max(1, Number(plan.durationDays) || 30) * 86400000
    );
    setStartDate(baseStart);
    setEndDate(nextEnd);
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
              اشتراک فعال، بازه زمانی و سقف کاربران کلینیک
            </CardTitle>
            <CardDescription className="text-xs">
              بازه شروع تا پایان اعتبار پلن را تعیین کنید و سقف کاربران فعال مرکز را مدیریت نمایید
            </CardDescription>
          </div>
          <Badge className="bg-primary text-primary-foreground text-xs px-3 py-1">
            {activePlan ? activePlan.name : "بدون پلن فعال"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
            <div className="lg:col-span-2 p-3.5 rounded-lg bg-background border border-border/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                  <CalendarRange className="h-4 w-4 text-primary" />
                  بازه اعتبار اشتراک (از تاریخ تا تاریخ)
                </span>
                <span className="text-xs font-bold text-primary">
                  {computedDaysRemaining.toLocaleString("fa-IR")} روز اعتبار
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">
                    از تاریخ (شروع)
                  </label>
                  <DatePicker
                    calendarType="shamsi"
                    value={startDate}
                    onValueChange={setStartDate}
                    placeholder="انتخاب تاریخ شروع"
                    className="w-full"
                    calendarProps={{
                      captionLayout: "dropdown",
                      startMonth: DEFAULT_START_MONTH,
                      endMonth: DEFAULT_END_MONTH,
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">
                    تا تاریخ (پایان اعتبار)
                  </label>
                  <DatePicker
                    calendarType="shamsi"
                    value={endDate}
                    onValueChange={setEndDate}
                    placeholder="انتخاب تاریخ پایان"
                    className="w-full"
                    calendarProps={{
                      captionLayout: "dropdown",
                      startMonth: DEFAULT_START_MONTH,
                      endMonth: DEFAULT_END_MONTH,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-background border border-border/60 flex flex-col justify-between">
              <div>
                <div className="text-xs text-muted-foreground flex items-center justify-between">
                  <span>تعداد کاربران فعال کلینیک</span>
                  <Users className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="text-2xl font-bold mt-1 text-foreground">
                  {safeActiveStaff.toLocaleString("fa-IR")} /{" "}
                  {safeEffectiveMaxStaff.toLocaleString("fa-IR")} نفر
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  value={maxStaffInput}
                  onChange={(e) => setMaxStaffInput(e.target.value)}
                  placeholder="پیش‌فرض پلن"
                  className="h-8 text-xs"
                  dir="ltr"
                />
                <span className="text-[11px] text-muted-foreground shrink-0">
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
