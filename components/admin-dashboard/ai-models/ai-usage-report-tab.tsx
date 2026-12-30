// components/admin-dashboard/ai-models/ai-usage-report-tab.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  Wallet,
  DollarSign,
  Activity,
  Sparkles,
  Mic,
  Building2,
  Server,
  ExternalLink,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type AdminAiUsageRange = "7" | "30" | "90" | "all";

export interface AdminAiUsageReportData {
  range: AdminAiUsageRange;
  summary: {
    requestsCount: number;
    abortedCount: number;
    promptTokens: number;
    cachedPromptTokens: number;
    completionTokens: number;
    totalTokens: number;
    audioSeconds: number;
    baseModelCostUsd: number;
    providerCommissionUsd: number;
    providerCostUsd: number;
    providerCostToman: number;
    chargedAmountToman: number;
    netProfitToman: number;
  };
  byClinic: Array<{
    clinicId: string;
    clinicName: string;
    walletBalance: number;
    requestsCount: number;
    totalTokens: number;
    audioSeconds: number;
    providerCostUsd: number;
    providerCostToman: number;
    chargedAmountToman: number;
    netProfitToman: number;
  }>;
  byModel: Array<{
    providerKey: string;
    modelKey: string;
    kind: "LLM" | "STT";
    requestsCount: number;
    totalTokens: number;
    cachedPromptTokens: number;
    audioSeconds: number;
    providerCostUsd: number;
    providerCostToman: number;
    chargedAmountToman: number;
    netProfitToman: number;
  }>;
  recentLogs: Array<{
    id: string;
    clinicId: string;
    clinicName: string;
    staffName: string;
    providerKey: string;
    modelTitle: string;
    modelKey: string;
    kind: "LLM" | "STT";
    mode: string;
    promptTokens: number;
    cachedPromptTokens: number;
    completionTokens: number;
    totalTokens: number;
    audioSeconds: number;
    usdToTomanRate: number;
    providerCommissionPercent: number;
    providerCostUsd: number;
    providerCostToman: number;
    chargedAmountToman: number;
    netProfitToman: number;
    wasAborted: boolean;
    createdAt: string;
  }>;
}

const RANGE_OPTIONS: { value: AdminAiUsageRange; label: string }[] = [
  { value: "7", label: "۷ روز اخیر" },
  { value: "30", label: "۳۰ روز اخیر" },
  { value: "90", label: "۹۰ روز اخیر" },
  { value: "all", label: "کل دوره" },
];

const MODE_LABELS: Record<string, string> = {
  chat: "چت / ابزار",
  transcribe_only: "تایپ صوتی",
  voice_chat_stt: "صدای فرمان مستقیم",
};

function formatToman(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const normalized = Math.round(safe * 1_000_000) / 1_000_000;
  const ceiled = Math.ceil(normalized);
  return (ceiled === 0 ? 0 : ceiled).toLocaleString("fa-IR", {
    maximumFractionDigits: 0,
  });
}

function formatUsd(val: number): string {
  if (!val) return "$0";
  if (val < 0.001) return `$${val.toFixed(6)}`;
  if (val < 0.1) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(3).replace(/\.?0+$/, "")}`;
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

export function AiUsageReportTab({
  report,
}: {
  report: AdminAiUsageReportData;
}) {
  const router = useRouter();
  const { summary } = report;

  const effectiveMarginPercent =
    summary.providerCostToman > 0
      ? Math.round(
          ((summary.netProfitToman / summary.providerCostToman) * 100) * 10
        ) / 10
      : 0;

  const audioMinutes = Math.round((summary.audioSeconds / 60) * 10) / 10;

  return (
    <div className="space-y-6">
      {/* نوار انتخاب بازه زمانی */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5">
        <div>
          <h2 className="text-sm font-bold">
            گزارش مالی مصرف هوش مصنوعی و مقایسه هزینه پروایدرها با درآمد کلینیک‌ها
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            تمام مبالغ بر اساس اسنپ‌شات نرخ دلار و کمیسیون پروایدر در لحظه هر درخواست محاسبه شده‌اند.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-muted p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                router.push(
                  `/admin-dashboard/ai-models?tab=usage&days=${opt.value}`
                )
              }
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                report.range === opt.value
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* کارت‌های شاخص کلیدی */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-rose-500/25 shadow-xs">
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                هزینه پرداختی شما به پروایدرها
              </p>
              <p className="text-lg font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                {formatToman(summary.providerCostToman)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                {formatUsd(summary.providerCostUsd)} (Base{" "}
                {formatUsd(summary.baseModelCostUsd)} + Comm{" "}
                {formatUsd(summary.providerCommissionUsd)})
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600">
              <DollarSign className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/25 shadow-xs">
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                مبلغ کسرشده از کلینیک‌ها (درآمد)
              </p>
              <p className="text-lg font-extrabold tabular-nums text-foreground">
                {formatToman(summary.chargedAmountToman)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                از {report.byClinic.length.toLocaleString("fa-IR")} کلینیک فعال
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Wallet className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/30 bg-emerald-500/5 shadow-xs">
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">سود خالص پلتفرم</p>
              <p className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatToman(summary.netProfitToman)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
                حاشیه سود واقعی: {effectiveMarginPercent.toLocaleString("fa-IR")}٪
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
              <TrendingUp className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                کل درخواست‌ها و حجم مصرف
              </p>
              <p className="text-lg font-extrabold tabular-nums text-foreground">
                {summary.requestsCount.toLocaleString("fa-IR")}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  درخواست
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                {summary.totalTokens.toLocaleString("fa-IR")} توکن (کش:{" "}
                {summary.cachedPromptTokens.toLocaleString("fa-IR")}) •{" "}
                {audioMinutes.toLocaleString("fa-IR")} دقیقه صدا
                {summary.abortedCount > 0
                  ? ` • ${summary.abortedCount.toLocaleString("fa-IR")} توقف`
                  : ""}
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Activity className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* تفکیک بر اساس کلینیک و بر اساس پروایدر/مدل */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary" />
              گزارش مصرف به تفکیک کلینیک
            </CardTitle>
            <CardDescription className="text-xs">
              برای شارژ فوری کیف پول هر کلینیک، روی نام آن کلیک کنید.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-right">کلینیک</TableHead>
                    <TableHead className="text-right">درخواست / حجم</TableHead>
                    <TableHead className="text-right">هزینه پروایدر</TableHead>
                    <TableHead className="text-right">درآمد / سود (ت)</TableHead>
                    <TableHead className="text-left">کیف پول</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.byClinic.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        مصرفی در این بازه زمانی ثبت نشده است.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.byClinic.map((row) => (
                      <TableRow key={row.clinicId}>
                        <TableCell>
                          <Link
                            href={`/admin-dashboard/clinics/${row.clinicId}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <span>{row.clinicName}</span>
                            <ExternalLink className="size-3" />
                          </Link>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {row.clinicId}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div>
                            {row.requestsCount.toLocaleString("fa-IR")} درخواست
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {row.totalTokens.toLocaleString("fa-IR")} توکن
                            {row.audioSeconds > 0
                              ? ` • ${row.audioSeconds.toLocaleString("fa-IR")} ث`
                              : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div>{formatToman(row.providerCostToman)} ت</div>
                          <div
                            className="font-mono text-[10px] text-muted-foreground"
                            dir="ltr"
                          >
                            {formatUsd(row.providerCostUsd)}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div className="font-semibold">
                            {formatToman(row.chargedAmountToman)}
                          </div>
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            سود: +{formatToman(row.netProfitToman)}
                          </div>
                        </TableCell>
                        <TableCell className="text-left">
                          <Button
                            nativeButton={false}
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-[11px] tabular-nums"
                            render={
                              <Link
                                href={`/admin-dashboard/clinics/${row.clinicId}`}
                              />
                            }
                          >
                            <span dir="ltr">
                              {formatToman(row.walletBalance)}
                            </span>
                            <span>ت</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="size-4 text-primary" />
              گزارش مصرف به تفکیک پروایدر و مدل
            </CardTitle>
            <CardDescription className="text-xs">
              مقایسه هزینه واقعی و سودآوری مدل‌های صوتی و تحلیلی روی هر پروایدر
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-right">پروایدر / مدل</TableHead>
                    <TableHead className="text-right">تعداد</TableHead>
                    <TableHead className="text-right">هزینه پروایدر</TableHead>
                    <TableHead className="text-right">درآمد / سود (ت)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.byModel.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        مصرفی در این بازه زمانی ثبت نشده است.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.byModel.map((row) => (
                      <TableRow
                        key={`${row.providerKey}-${row.modelKey}-${row.kind}`}
                      >
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px]">
                              {row.providerKey}
                            </Badge>
                            <Badge variant="secondary" className="gap-1 text-[10px]">
                              {row.kind === "STT" ? (
                                <>
                                  <Mic className="size-2.5" />
                                  STT
                                </>
                              ) : (
                                <>
                                  <Sparkles className="size-2.5" />
                                  LLM
                                </>
                              )}
                            </Badge>
                          </div>
                          <div
                            dir="ltr"
                            className="mt-1 text-right font-mono text-[11px] text-muted-foreground"
                          >
                            {row.modelKey}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div>{row.requestsCount.toLocaleString("fa-IR")}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {row.kind === "STT" && row.totalTokens === 0 ? (
                              <span>
                                {row.audioSeconds.toLocaleString("fa-IR")} ث
                              </span>
                            ) : (
                              <span>
                                {row.totalTokens.toLocaleString("fa-IR")} توکن
                                {row.cachedPromptTokens > 0
                                  ? ` (کش: ${row.cachedPromptTokens.toLocaleString("fa-IR")})`
                                  : ""}
                                {row.kind === "STT" && row.audioSeconds > 0
                                  ? ` • ${row.audioSeconds.toLocaleString("fa-IR")} ث`
                                  : ""}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div>{formatToman(row.providerCostToman)} ت</div>
                          <div
                            className="font-mono text-[10px] text-muted-foreground"
                            dir="ltr"
                          >
                            {formatUsd(row.providerCostUsd)}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          <div className="font-semibold">
                            {formatToman(row.chargedAmountToman)}
                          </div>
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            +{formatToman(row.netProfitToman)}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* جدول ریز ۵۰ لاگ اخیر */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            ریز درخواست‌های اخیر هوش مصنوعی (۵۰ مورد آخر)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="text-right">کلینیک / کاربر</TableHead>
                  <TableHead className="text-right">پروایدر و مدل</TableHead>
                  <TableHead className="text-right">مصرف (توکن / صدا)</TableHead>
                  <TableHead className="text-right">هزینه پروایدر</TableHead>
                  <TableHead className="text-right">کسر کلینیک / سود</TableHead>
                  <TableHead className="text-right">تاریخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.recentLogs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      هنوز درخواستی در این بازه زمانی ثبت نشده است.
                    </TableCell>
                  </TableRow>
                ) : (
                  report.recentLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs">
                        <Link
                          href={`/admin-dashboard/clinics/${log.clinicId}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {log.clinicName}
                        </Link>
                        <div className="text-[11px] text-muted-foreground">
                          {log.staffName} • {MODE_LABELS[log.mode] || log.mode}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="font-medium">{log.modelTitle}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {log.providerKey}
                          </Badge>
                          {log.wasAborted && (
                            <Badge variant="destructive" className="text-[10px]">
                              متوقف‌شده
                            </Badge>
                          )}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          کمیسیون:{" "}
                          {log.providerCommissionPercent.toLocaleString("fa-IR")}٪
                          • دلار: {log.usdToTomanRate.toLocaleString("fa-IR")} ت
                        </div>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {log.kind === "STT" && log.totalTokens === 0 ? (
                          <span>
                            {log.audioSeconds.toLocaleString("fa-IR")} ثانیه صدا
                          </span>
                        ) : (
                          <div className="space-y-0.5 text-[11px]">
                            <div>
                              ورودی:{" "}
                              {Math.max(
                                0,
                                log.promptTokens - log.cachedPromptTokens
                              ).toLocaleString("fa-IR")}
                              {log.cachedPromptTokens > 0
                                ? ` • کش: ${log.cachedPromptTokens.toLocaleString("fa-IR")}`
                                : ""}
                            </div>
                            <div className="text-muted-foreground">
                              خروجی:{" "}
                              {log.completionTokens.toLocaleString("fa-IR")}
                              {log.kind === "STT" && log.audioSeconds > 0
                                ? ` • ${log.audioSeconds.toLocaleString("fa-IR")} ثانیه صدا`
                                : ""}
                            </div>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        <div>{formatToman(log.providerCostToman)} تومان</div>
                        <div
                          className="font-mono text-[10px] text-muted-foreground"
                          dir="ltr"
                        >
                          {formatUsd(log.providerCostUsd)}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        <div className="font-semibold">
                          {formatToman(log.chargedAmountToman)} تومان
                        </div>
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                          سود: +{formatToman(log.netProfitToman)} ت
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatTehranDateTime(log.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
