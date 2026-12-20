"use client";

import { useState } from "react";
import {
  CalendarClock,
  Check,
  Coins,
  Copy,
  Gift,
  Sparkles,
  Tag,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toastManager } from "@/components/ui/toast";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";

export interface ClinicOfferDiscountItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type: "PERCENT" | "FIXED_AMOUNT";
  value: number;
  maxDiscountAmount: number | null;
  minInvoiceAmount: number;
  validToIso: string;
  isExclusive: boolean;
  remainingClientUses: number | null;
  serviceTitles: string[];
}

export interface ClinicOfferCashbackItem {
  id: string;
  title: string;
  description: string | null;
  type: "PERCENT" | "FIXED_AMOUNT";
  value: number;
  maxCashbackAmount: number | null;
  validToIso: string;
  serviceTitles: string[];
}

export function ClinicOffersTab({
  clinicName,
  discounts,
  cashbacks,
}: {
  clinicName: string;
  discounts: ClinicOfferDiscountItem[];
  cashbacks: ClinicOfferCashbackItem[];
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const exclusiveDiscounts = discounts.filter((d) => d.isExclusive);
  const publicDiscounts = discounts.filter((d) => !d.isExclusive);

  async function handleCopyCode(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      toastManager.add({
        type: "success",
        title: "کد تخفیف کپی شد",
        description: `کد «${code}» در کلیپ‌بورد ذخیره شد.`,
      });
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      toastManager.add({
        type: "error",
        title: "خطا در کپی کد",
        description: "لطفاً کد تخفیف را به‌صورت دستی کپی کنید.",
      });
    }
  }

  if (discounts.length === 0 && cashbacks.length === 0) {
    return (
      <Card className="border-dashed border-border shadow-none">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <Gift className="size-8 text-muted-foreground/60" />
          <p className="text-sm font-medium text-foreground">
            در حال حاضر آفر یا کد تخفیف فعالی وجود ندارد
          </p>
          <p className="text-xs text-muted-foreground">
            به محض انتشار تخفیف یا کش‌بک جدید در «{clinicName}»، در این بخش نمایش داده می‌شود.
          </p>
        </CardContent>
      </Card>
    );
  }

  const renderDiscountCard = (item: ClinicOfferDiscountItem) => {
    const isCopied = copiedId === item.id;
    return (
      <Card
        key={item.id}
        className={
          item.isExclusive
            ? "border-primary/40 bg-primary/5 shadow-none"
            : "border-border/80 shadow-none"
        }
      >
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-foreground">
                  {item.title}
                </h3>
                {item.isExclusive && (
                  <Badge className="gap-1 text-[10px]">
                    <Sparkles className="size-3" />
                    اختصاصی شما
                  </Badge>
                )}
              </div>
              {item.description && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-primary/12 px-3 py-1.5 text-sm font-bold text-primary tabular-nums">
              {item.type === "PERCENT" ? (
                <span>{toPersianDigits(String(item.value))}٪ تخفیف</span>
              ) : (
                <>
                  <span>{toPersianDigits(item.value.toLocaleString("en-US"))}</span>
                  <TomanIcon className="size-3.5" />
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-primary/35 bg-background/80 px-3 py-2">
            <div className="flex items-center gap-2">
              <Tag className="size-4 text-primary" />
              <span
                dir="ltr"
                className="font-mono text-sm font-bold tracking-wider text-foreground"
              >
                {item.code}
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant={isCopied ? "default" : "outline"}
              className="h-8 gap-1.5 text-xs"
              onClick={() => void handleCopyCode(item.id, item.code)}
            >
              {isCopied ? (
                <>
                  <Check className="size-3.5" />
                  کپی شد
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  کپی کد
                </>
              )}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarClock className="size-3.5" />
              اعتبار تا {formatJalali(new Date(item.validToIso))}
            </span>

            {item.maxDiscountAmount && item.maxDiscountAmount > 0 && (
              <span className="flex items-center gap-1 tabular-nums">
                سقف تخفیف:{" "}
                {toPersianDigits(item.maxDiscountAmount.toLocaleString("en-US"))}{" "}
                تومان
              </span>
            )}

            {item.minInvoiceAmount > 0 && (
              <span className="flex items-center gap-1 tabular-nums">
                حداقل فاکتور:{" "}
                {toPersianDigits(item.minInvoiceAmount.toLocaleString("en-US"))}{" "}
                تومان
              </span>
            )}

            {item.remainingClientUses !== null && (
              <span>
                دفعات باقی‌مانده:{" "}
                {toPersianDigits(String(item.remainingClientUses))} بار
              </span>
            )}
          </div>

          {item.serviceTitles.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-muted-foreground">
                خدمات مشمول:
              </span>
              {item.serviceTitles.slice(0, 4).map((title) => (
                <Badge key={title} variant="secondary" className="text-[10px]">
                  {title}
                </Badge>
              ))}
              {item.serviceTitles.length > 4 && (
                <Badge variant="outline" className="text-[10px]">
                  +{toPersianDigits(String(item.serviceTitles.length - 4))} مورد دیگر
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {exclusiveDiscounts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            <h2 className="text-sm font-bold">کدهای تخفیف اختصاصی شما</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {exclusiveDiscounts.map(renderDiscountCard)}
          </div>
        </section>
      )}

      {publicDiscounts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Tag className="size-4 text-primary" />
            <h2 className="text-sm font-bold">آفرها و کدهای تخفیف کلینیک</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {publicDiscounts.map(renderDiscountCard)}
          </div>
        </section>
      )}

      {cashbacks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Coins className="size-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold">کش‌بک‌های فعال (شارژ هدیه کیف پول)</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {cashbacks.map((cb) => (
              <Card
                key={cb.id}
                className="border-emerald-500/30 bg-emerald-500/5 shadow-none"
              >
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-foreground">
                        {cb.title}
                      </h3>
                      {cb.description && (
                        <p className="text-xs text-muted-foreground">
                          {cb.description}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant="secondary"
                      className="shrink-0 gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    >
                      {cb.type === "PERCENT" ? (
                        <span>{toPersianDigits(String(cb.value))}٪ کش‌بک</span>
                      ) : (
                        <>
                          <span>
                            {toPersianDigits(cb.value.toLocaleString("en-US"))}
                          </span>
                          <TomanIcon className="size-3" />
                        </>
                      )}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <CalendarClock className="size-3.5" />
                      فعال تا {formatJalali(new Date(cb.validToIso))}
                    </span>
                    {cb.maxCashbackAmount && cb.maxCashbackAmount > 0 && (
                      <span className="tabular-nums">
                        سقف کش‌بک:{" "}
                        {toPersianDigits(
                          cb.maxCashbackAmount.toLocaleString("en-US")
                        )}{" "}
                        تومان
                      </span>
                    )}
                  </div>

                  {cb.serviceTitles.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-muted-foreground">
                        خدمات مشمول:
                      </span>
                      {cb.serviceTitles.slice(0, 4).map((title) => (
                        <Badge
                          key={title}
                          variant="secondary"
                          className="text-[10px]"
                        >
                          {title}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
