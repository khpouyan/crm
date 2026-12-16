"use client";

import { Calendar, ReceiptText, Stethoscope } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { TomanIcon } from "@/components/ui/toman-icon";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";

export interface ClinicServiceRecordItem {
  id: string;
  serviceTitle: string;
  subServiceTitle: string;
  therapistName: string | null;
  performedAtIso: string;
  finalPrice: number;
  description: string | null;
}

export function ClinicServicesTab({
  services,
}: {
  services: ClinicServiceRecordItem[];
}) {
  const totalSpent = services.reduce((sum, s) => sum + (s.finalPrice || 0), 0);

  return (
    <div className="space-y-4">
      <Card className="border-border/80 bg-muted/40 shadow-none">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ReceiptText className="size-4" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">مجموع هزینه خدمات در این کلینیک</p>
              <p className="mt-0.5 flex items-center gap-1 text-base font-bold tabular-nums">
                {toPersianDigits(totalSpent.toLocaleString("en-US"))}
                <TomanIcon className="size-4 text-muted-foreground" />
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            تعداد کل: {toPersianDigits(String(services.length))} خدمت
          </span>
        </CardContent>
      </Card>

      {services.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Stethoscope className="size-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              هنوز خدمتی در این کلینیک برای شما ثبت نشده است.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {services.map((item) => (
            <Card key={item.id} className="border-border/80 shadow-none">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-bold">
                    {item.serviceTitle}
                    {item.subServiceTitle ? ` — ${item.subServiceTitle}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      {formatJalali(new Date(item.performedAtIso))}
                    </span>
                    {item.therapistName && (
                      <span className="flex items-center gap-1">
                        <Stethoscope className="size-3.5" />
                        {item.therapistName}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="pt-1 text-xs text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1 self-end rounded-lg bg-muted/60 px-3 py-1.5 text-sm font-bold tabular-nums sm:self-center">
                  {toPersianDigits(item.finalPrice.toLocaleString("en-US"))}
                  <TomanIcon className="size-3.5 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
