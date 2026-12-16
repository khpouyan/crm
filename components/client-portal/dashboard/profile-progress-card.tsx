import Link from "next/link";
import { ArrowLeft, Gift, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { toPersianDigits } from "@/lib/localization/persian-date";

interface ProfileProgressCardProps {
  percentage: number;
  missingLabels: string[];
  hasRewardEligibleClinic: boolean;
}

export function ProfileProgressCard({
  percentage,
  missingLabels,
  hasRewardEligibleClinic,
}: ProfileProgressCardProps) {
  if (percentage >= 100) return null;

  return (
    <Card className="border-primary/25 bg-primary/5 shadow-none">
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {hasRewardEligibleClinic ? (
                <Gift className="size-4 text-primary" />
              ) : (
                <Sparkles className="size-4 text-primary" />
              )}
              <span className="text-sm font-semibold">
                تکمیل پروفایل ({toPersianDigits(String(percentage))}٪)
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {hasRewardEligibleClinic
                ? "با تکمیل پروفایل، پاداش کیف پول دریافت کنید"
                : "اطلاعات شما در تمام کلینیک‌ها همگام می‌شود"}
            </span>
          </div>

          <Progress value={percentage} className="h-2" />

          {missingLabels.length > 0 && (
            <p className="text-xs text-muted-foreground">
              موارد باقی‌مانده: {missingLabels.slice(0, 3).join("، ")}
              {missingLabels.length > 3 ? " و..." : ""}
            </p>
          )}
        </div>

        <Link
          href="/dashboard/profile"
          className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 sm:w-auto"
        >
          تکمیل پروفایل
          <ArrowLeft className="size-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
