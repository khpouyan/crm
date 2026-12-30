// components/admin-dashboard/clinics/clinic-profile/clinic-wallet-tab.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Sparkles,
  Plus,
  Minus,
  Loader2,
  TrendingUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PriceInput } from "@/components/ui/price-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toastManager } from "@/components/ui/toast";
import { adjustClinicWalletByAdminAction } from "@/app/admin-dashboard/(dashboard)/clinics/actions";
import type {
  ClinicWalletCategoryValue,
  ClinicWalletStatsSummary,
  ClinicWalletTransactionItem,
  ClinicWalletTxTypeValue,
} from "./types";

interface ClinicWalletTabProps {
  clinicId: string;
  clinicName: string;
  walletBalance: number;
  summary?: ClinicWalletStatsSummary;
  transactions: ClinicWalletTransactionItem[];
}

const WALLET_CATEGORY_OPTIONS: {
  value: ClinicWalletCategoryValue;
  label: string;
}[] = [
  { value: "OTHER", label: "شارژ عمومی / سایر" },
  { value: "AI_ASSISTANT", label: "دستیار هوش مصنوعی" },
  { value: "SMS", label: "پیامک" },
  { value: "VOICE_CALL", label: "تماس صوتی" },
  { value: "STORAGE", label: "فضای ذخیره‌سازی" },
  { value: "SUBSCRIPTION", label: "اشتراک و ماژول‌ها" },
];

const CATEGORY_LABELS: Record<ClinicWalletCategoryValue, string> = {
  AI_ASSISTANT: "هوش مصنوعی",
  SMS: "پیامک",
  VOICE_CALL: "تماس صوتی",
  STORAGE: "فضای ابری",
  SUBSCRIPTION: "اشتراک",
  OTHER: "عمومی / سایر",
};

const TX_TYPE_LABELS: Record<ClinicWalletTxTypeValue, string> = {
  CHARGE: "شارژ",
  DEDUCT: "کسر مصرف",
  REFUND: "برگشت وجه",
  ADJUSTMENT: "اصلاح دستی",
};

const PRESET_AMOUNTS = [100_000, 500_000, 1_000_000, 5_000_000];

function formatToman(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const normalized = Math.round(safe * 1_000_000) / 1_000_000;
  const ceiled = Math.ceil(normalized);
  return (ceiled === 0 ? 0 : ceiled).toLocaleString("fa-IR", {
    maximumFractionDigits: 0,
  });
}

function formatTehranDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(dt);
}

export function ClinicWalletTab({
  clinicId,
  clinicName,
  walletBalance,
  summary,
  transactions,
}: ClinicWalletTabProps) {
  const router = useRouter();
  const [operation, setOperation] = React.useState<"CHARGE" | "DEDUCT">(
    "CHARGE"
  );
  const [amount, setAmount] = React.useState<number | null>(500_000);
  const [category, setCategory] =
    React.useState<ClinicWalletCategoryValue>("OTHER");
  const [title, setTitle] = React.useState("شارژ کیف پول واحد توسط مدیرکل");
  const [description, setDescription] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const aiProfitToman =
    (summary?.aiChargedToman ?? 0) - (summary?.aiProviderCostToman ?? 0);

  function handleOperationChange(next: "CHARGE" | "DEDUCT") {
    setOperation(next);
    if (
      title === "شارژ کیف پول واحد توسط مدیرکل" ||
      title === "اصلاح کاهشی کیف پول توسط مدیرکل"
    ) {
      setTitle(
        next === "CHARGE"
          ? "شارژ کیف پول واحد توسط مدیرکل"
          : "اصلاح کاهشی کیف پول توسط مدیرکل"
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const numericAmount = Number(amount) || 0;
    if (numericAmount <= 0) {
      toastManager.add({
        type: "error",
        title: "مبلغ نامعتبر",
        description: "لطفاً مبلغ معتبر بزرگ‌تر از صفر وارد کنید.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await adjustClinicWalletByAdminAction({
        clinicId,
        operation,
        amount: numericAmount,
        category,
        title,
        description,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت تراکنش کیف پول",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title:
          operation === "CHARGE"
            ? "کیف پول کلینیک شارژ شد"
            : "کسر دستی از کیف پول ثبت شد",
        description: `مانده جدید «${clinicName}»: ${formatToman(res.balanceAfter ?? 0)} تومان`,
      });
      setDescription("");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* کارت‌های آماری کیف پول واحد و مصرف AI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-primary/25 bg-primary/5 shadow-xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                مانده فعلی کیف پول واحد
              </p>
              <p className="mt-1 text-lg font-extrabold tabular-nums text-foreground">
                <span dir="ltr">{formatToman(walletBalance)}</span>{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Wallet className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                مجموع شارژ / واریزی
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatToman(summary?.totalChargedToman ?? 0)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <ArrowDownCircle className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                مجموع مصرف هوش مصنوعی
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {formatToman(summary?.aiChargedToman ?? 0)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {(summary?.aiRequestsCount ?? 0).toLocaleString("fa-IR")} درخواست
                • {(summary?.aiTotalTokens ?? 0).toLocaleString("fa-IR")} توکن
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Sparkles className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                سود خالص AI این کلینیک
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatToman(aiProfitToman)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                هزینه پروایدر: {formatToman(summary?.aiProviderCostToman ?? 0)} ت
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
              <TrendingUp className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* فرم شارژ / اصلاح دستی توسط سوپرادمین */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="border-b border-border/40 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Wallet className="size-4 text-primary" />
            شارژ یا اصلاح دستی کیف پول واحد
          </CardTitle>
          <CardDescription className="text-xs">
            تمام سرویس‌های مصرفی کلینیک (هوش مصنوعی، پیامک، فضای ابری و...) از همین کیف پول واحد کسر می‌شوند.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1 sm:max-w-sm">
              <button
                type="button"
                onClick={() => handleOperationChange("CHARGE")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  operation === "CHARGE"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Plus className="size-3.5" />
                شارژ / افزایش موجودی
              </button>
              <button
                type="button"
                onClick={() => handleOperationChange("DEDUCT")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  operation === "DEDUCT"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Minus className="size-3.5" />
                کسر / اصلاح کاهشی
              </button>
            </div>

            <FieldGroup>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field>
                  <FieldLabel>مبلغ (تومان) *</FieldLabel>
                  <PriceInput
                    locale="fa-IR"
                    min={0}
                    value={amount}
                    onValueChange={setAmount}
                    placeholder="مثلاً ۵۰۰,۰۰۰"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PRESET_AMOUNTS.map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-[10px] tabular-nums"
                        onClick={() => setAmount(preset)}
                      >
                        +{preset.toLocaleString("fa-IR")}
                      </Button>
                    ))}
                  </div>
                </Field>

                <Field>
                  <FieldLabel>دسته‌بندی تراکنش</FieldLabel>
                  <Select
                    value={category}
                    items={WALLET_CATEGORY_OPTIONS}
                    onValueChange={(v) =>
                      v && setCategory(v as ClinicWalletCategoryValue)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WALLET_CATEGORY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel>عنوان تراکنش *</FieldLabel>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="عنوان قابل نمایش در گردش حساب"
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel>توضیحات / شماره پیگیری (اختیاری)</FieldLabel>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="مثلاً: واریز کارت‌به‌کارت شماره پیگیری ۱۲۳۴۵ یا هدیه راه‌اندازی..."
                />
              </Field>
            </FieldGroup>

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting}
                variant={operation === "CHARGE" ? "default" : "destructive"}
                className="gap-1.5 text-xs"
              >
                {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
                {operation === "CHARGE"
                  ? "ثبت شارژ کیف پول"
                  : "ثبت کسر دستی از کیف پول"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* جدول تاریخچه گردش کیف پول */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">
            تاریخچه تراکنش‌های کیف پول واحد (۵۰ مورد اخیر)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="text-right">نوع</TableHead>
                  <TableHead className="text-right">دسته</TableHead>
                  <TableHead className="text-right">شرح تراکنش</TableHead>
                  <TableHead className="text-right">مبلغ (تومان)</TableHead>
                  <TableHead className="text-right">مانده پس از تراکنش</TableHead>
                  <TableHead className="text-right">تاریخ و ساعت</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      هنوز تراکنشی در کیف پول واحد این کلینیک ثبت نشده است.
                    </TableCell>
                  </TableRow>
                ) : (
                  transactions.map((tx) => {
                    const isPositive =
                      tx.type === "CHARGE" || tx.type === "REFUND";
                    return (
                      <TableRow key={tx.id}>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`gap-1 text-[11px] ${
                              isPositive
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400"
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownCircle className="size-3" />
                            ) : (
                              <ArrowUpCircle className="size-3" />
                            )}
                            {TX_TYPE_LABELS[tx.type]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-[11px]">
                            {CATEGORY_LABELS[tx.category]}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-sm">
                          <div className="text-xs font-medium">{tx.title}</div>
                          {tx.description && (
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {tx.description}
                            </div>
                          )}
                        </TableCell>
                        <TableCell
                          className={`font-semibold tabular-nums text-xs ${
                            isPositive
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          <span dir="ltr">
                            {isPositive ? "+" : "-"}
                            {formatToman(tx.amount)}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <span dir="ltr">{formatToman(tx.balanceAfter)}</span>{" "}
                          تومان
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatTehranDateTime(tx.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
