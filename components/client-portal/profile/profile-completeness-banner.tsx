"use client";

import { CheckCircle2, Gift, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toPersianDigits } from "@/lib/localization/persian-date";

export interface ClinicRewardProgress {
  clinicId: string;
  clinicName: string;
  rewardAmount: number;
  percentage: number;
  claimed: boolean;
  missingLabels: string[];
}

interface ProfileCompletenessBannerProps {
  overallPercentage: number;
  missingLabels: string[];
  clinicRewards: ClinicRewardProgress[];
}

export function ProfileCompletenessBanner({
  overallPercentage,
  missingLabels,
  clinicRewards,
}: ProfileCompletenessBannerProps) {
  return (
    <Card className="border-primary/25 bg-primary/5 shadow-none">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {overallPercentage === 100 ? (
                <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Sparkles className="size-5 text-primary" />
              )}
              <span className="text-sm font-bold">
                میزان تکمیل پروفایل: {toPersianDigits(String(overallPercentage))}٪
              </span>
            </div>
            <Badge variant={overallPercentage === 100 ? "default" : "secondary"}>
              {overallPercentage === 100 ? "تکمیل‌شده" : "در حال تکمیل"}
            </Badge>
          </div>

          <Progress value={overallPercentage} className="h-2.5" />

          {missingLabels.length > 0 && (
            <p className="text-xs text-muted-foreground">
              موارد باقی‌مانده: {missingLabels.join("، ")}
            </p>
          )}
        </div>

        {clinicRewards.length > 0 && (
          <div className="space-y-2 border-t border-primary/15 pt-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Gift className="size-4" />
              پاداش تکمیل پروفایل در کلینیک‌های شما:
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {clinicRewards.map((cr) => (
                <div
                  key={cr.clinicId}
                  className="rounded-xl border border-border/70 bg-card p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{cr.clinicName}</span>
                    {cr.claimed ? (
                      <Badge variant="secondary" className="text-[10px]">
                        دریافت شد
                      </Badge>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                        +{toPersianDigits(cr.rewardAmount.toLocaleString("en-US"))}
                        <TomanIcon className="size-3.5" />
                      </span>
                    )}
                  </div>
                  {!cr.claimed && (
                    <div className="mt-2 space-y-1">
                      <Progress value={cr.percentage} className="h-1.5" />
                      <p className="text-[11px] text-muted-foreground">
                        {toPersianDigits(String(cr.percentage))}٪ تکمیل
                        {cr.missingLabels.length > 0
                          ? ` • باقی‌مانده: ${cr.missingLabels.slice(0, 2).join("، ")}`
                          : ""}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
