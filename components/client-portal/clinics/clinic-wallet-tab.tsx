"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Wallet,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toastManager } from "@/components/ui/toast";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";
import { sandboxTopupClinicWalletAction } from "@/app/dashboard/(portal)/clinics/[clinicId]/actions";

export interface ClinicWalletTxItem {
  id: string;
  type: string;
  source: string;
  amount: number;
  description: string | null;
  createdAtIso: string;
}

const PRESET_AMOUNTS = [100_000, 250_000, 500_000, 1_000_000];

const SOURCE_LABELS: Record<string, string> = {
  PORTAL_TOPUP: "شارژ آنلاین",
  PROFILE_REWARD: "پاداش تکمیل پروفایل",
  CASHBACK: "کش‌بک",
  INVOICE_PAYMENT: "پرداخت فاکتور",
  DEPOSIT: "بیعانه نوبت",
  MANUAL: "تراکنش دستی کلینیک",
};

export function ClinicWalletTab({
  clinicId,
  clinicName,
  balance,
  transactions,
}: {
  clinicId: string;
  clinicName: string;
  balance: number;
  transactions: ClinicWalletTxItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amountRaw, setAmountRaw] = useState("250000");
  const [isPending, startTransition] = useTransition();

  const numericAmount = Number(
    normalizePersianDigits(amountRaw).replace(/\D/g, "") || "0"
  );

  const handleSandboxPayment = (outcome: "SUCCESS" | "FAILED") => {
    startTransition(async () => {
      const res = await sandboxTopupClinicWalletAction({
        clinicId,
        amount: numericAmount,
        outcome,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "شارژ کیف پول انجام نشد",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "کیف پول شارژ شد",
        description: `مبلغ ${toPersianDigits(
          numericAmount.toLocaleString("en-US")
        )} تومان به کیف پول «${clinicName}» اضافه شد.`,
      });
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <Card className="border-primary/25 bg-primary/5 shadow-none">
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Wallet className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                موجودی کیف پول شما در {clinicName}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-2xl font-bold tabular-nums">
                {toPersianDigits(balance.toLocaleString("en-US"))}
                <TomanIcon className="size-5 text-muted-foreground" />
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full gap-1.5 sm:w-auto"
          >
            <Plus className="size-4" />
            شارژ کیف پول
          </Button>
        </CardContent>
      </Card>

      {transactions.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Wallet className="size-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              هنوز تراکنشی برای کیف پول این کلینیک ثبت نشده است.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => {
            const isCredit = tx.type === "CREDIT" || tx.type === "CASHBACK";
            return (
              <Card key={tx.id} className="border-border/80 shadow-none">
                <CardContent className="flex items-center justify-between gap-3 p-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                        isCredit
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="size-4" />
                      ) : (
                        <ArrowUpRight className="size-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        {SOURCE_LABELS[tx.source] ?? "تراکنش کیف پول"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tx.description || formatJalali(new Date(tx.createdAtIso))}
                      </p>
                    </div>
                  </div>

                  <div className="text-end">
                    <p
                      className={`flex items-center justify-end gap-1 text-sm font-bold tabular-nums ${
                        isCredit
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      <span>{isCredit ? "+" : "-"}</span>
                      {toPersianDigits(tx.amount.toLocaleString("en-US"))}
                      <TomanIcon className="size-3.5" />
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatJalali(new Date(tx.createdAtIso))}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ResponsiveDialog open={open} onOpenChange={setOpen} drawerPosition="bottom">
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>شارژ کیف پول {clinicName}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              مبلغ دلخواه خود را انتخاب کنید. در حال حاضر درگاه پرداخت در حالت آزمایشی (Sandbox) فعال است.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
            <FieldGroup className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {PRESET_AMOUNTS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    variant={numericAmount === preset ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAmountRaw(String(preset))}
                    className="gap-1 tabular-nums"
                  >
                    {toPersianDigits(preset.toLocaleString("en-US"))}
                    <TomanIcon className="size-3.5" />
                  </Button>
                ))}
              </div>

              <Field>
                <FieldLabel htmlFor="wallet-topup-amount">مبلغ شارژ (تومان)</FieldLabel>
                <Input
                  id="wallet-topup-amount"
                  dir="ltr"
                  inputMode="numeric"
                  value={
                    numericAmount > 0
                      ? toPersianDigits(numericAmount.toLocaleString("en-US"))
                      : ""
                  }
                  onChange={(e) =>
                    setAmountRaw(
                      normalizePersianDigits(e.target.value).replace(/\D/g, "")
                    )
                  }
                  placeholder="۲۵۰,۰۰۰"
                  className="font-mono text-base"
                  disabled={isPending}
                />
                <FieldDescription>
                  حداقل مبلغ شارژ ۱۰,۰۰۰ تومان است.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter className="flex-col gap-2 sm:flex-row">
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>

            <Button
              type="button"
              variant="destructive"
              className="w-full gap-1.5 sm:w-auto"
              onClick={() => handleSandboxPayment("FAILED")}
              disabled={isPending || numericAmount < 10_000}
            >
              <XCircle className="size-4" />
              شبیه‌سازی ناموفق
            </Button>

            <Button
              type="button"
              className="w-full gap-1.5 sm:w-auto"
              onClick={() => handleSandboxPayment("SUCCESS")}
              disabled={isPending || numericAmount < 10_000}
            >
              <CheckCircle2 className="size-4" />
              {isPending ? "در حال پردازش..." : "پرداخت موفق (تست)"}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
