// components/clinic-dashboard/wallet/clinic-wallet-client.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Sparkles,
  Mic,
  LifeBuoy,
  MessageSquare,
  HardDrive,
  PhoneCall,
  Layers,
  Receipt,
  Cpu,
  AlertTriangle,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type ClinicWalletRange = "7" | "30" | "90" | "all";
export type ClinicWalletTabKey = "transactions" | "ai-usage";
export type ClinicWalletCategoryKey =
  | "AI_ASSISTANT"
  | "SMS"
  | "VOICE_CALL"
  | "STORAGE"
  | "SUBSCRIPTION"
  | "OTHER";
export type ClinicWalletCategoryFilter = "ALL" | ClinicWalletCategoryKey;

export interface ClinicWalletClientProps {
  clinicName: string;
  walletBalance: number;
  smsBalance: number;
  range: ClinicWalletRange;
  initialTab: ClinicWalletTabKey;
  selectedCategory: ClinicWalletCategoryFilter;
  summary: {
    totalChargedToman: number;
    totalDeductedToman: number;
    aiRequestsCount: number;
    aiTotalTokens: number;
    aiCachedTokens: number;
    aiAudioSeconds: number;
    aiChargedToman: number;
  };
  categoryBreakdown: Array<{
    category: ClinicWalletCategoryKey;
    amountToman: number;
    count: number;
  }>;
  transactions: Array<{
    id: string;
    type: "CHARGE" | "DEDUCT" | "REFUND" | "ADJUSTMENT";
    category: ClinicWalletCategoryKey;
    amount: number;
    balanceAfter: number;
    title: string;
    description: string | null;
    createdAt: string;
  }>;
  aiByModel: Array<{
    key: string;
    modelTitle: string;
    kind: "LLM" | "STT";
    requestsCount: number;
    uncachedPromptTokens: number;
    cachedPromptTokens: number;
    completionTokens: number;
    totalTokens: number;
    audioSeconds: number;
    chargedAmountToman: number;
  }>;
  recentAiLogs: Array<{
    id: string;
    staffName: string;
    modelTitle: string;
    kind: "LLM" | "STT";
    mode: string;
    uncachedPromptTokens: number;
    cachedPromptTokens: number;
    completionTokens: number;
    totalTokens: number;
    audioSeconds: number;
    chargedAmountToman: number;
    wasAborted: boolean;
    createdAt: string;
  }>;
}

const RANGE_OPTIONS: { value: ClinicWalletRange; label: string }[] = [
  { value: "7", label: "۷ روز اخیر" },
  { value: "30", label: "۳۰ روز اخیر" },
  { value: "90", label: "۹۰ روز اخیر" },
  { value: "all", label: "کل دوره" },
];

const CATEGORY_META: Record<
  ClinicWalletCategoryKey,
  { label: string; icon: React.ElementType }
> = {
  AI_ASSISTANT: { label: "هوش مصنوعی", icon: Sparkles },
  SMS: { label: "پیامک", icon: MessageSquare },
  VOICE_CALL: { label: "تماس صوتی", icon: PhoneCall },
  STORAGE: { label: "فضای ابری", icon: HardDrive },
  SUBSCRIPTION: { label: "اشتراک و ماژول", icon: Layers },
  OTHER: { label: "عمومی / سایر", icon: Receipt },
};

const CATEGORY_FILTERS: { value: ClinicWalletCategoryFilter; label: string }[] =
  [
    { value: "ALL", label: "همه دسته‌ها" },
    { value: "AI_ASSISTANT", label: "هوش مصنوعی" },
    { value: "SMS", label: "پیامک" },
    { value: "STORAGE", label: "فضای ابری" },
    { value: "VOICE_CALL", label: "تماس صوتی" },
    { value: "SUBSCRIPTION", label: "اشتراک" },
    { value: "OTHER", label: "عمومی / سایر" },
  ];

const TX_TYPE_LABELS: Record<
  "CHARGE" | "DEDUCT" | "REFUND" | "ADJUSTMENT",
  string
> = {
  CHARGE: "شارژ",
  DEDUCT: "کسر مصرف",
  REFUND: "برگشت وجه",
  ADJUSTMENT: "اصلاح حساب",
};

const MODE_LABELS: Record<string, string> = {
  chat: "چت و ابزارها",
  transcribe_only: "تایپ صوتی",
  voice_chat_stt: "صدای فرمان مستقیم",
};

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs";

function formatToman(value: number): string {
  return (Number(value) || 0).toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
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

export function ClinicWalletClient({
  clinicName,
  walletBalance,
  smsBalance,
  range,
  initialTab,
  selectedCategory,
  summary,
  categoryBreakdown,
  transactions,
  aiByModel,
  recentAiLogs,
}: ClinicWalletClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] =
    React.useState<ClinicWalletTabKey>(initialTab);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  function navigateWithParams(next: {
    tab?: ClinicWalletTabKey;
    days?: ClinicWalletRange;
    category?: ClinicWalletCategoryFilter;
  }) {
    const params = new URLSearchParams();
    params.set("tab", next.tab ?? activeTab);
    params.set("days", next.days ?? range);
    const cat = next.category ?? selectedCategory;
    if (cat !== "ALL") {
      params.set("category", cat);
    }
    router.push(`/clinic-dashboard/wallet?${params.toString()}`);
  }

  const audioMinutes = Math.round((summary.aiAudioSeconds / 60) * 10) / 10;
  const isBalanceLow = walletBalance <= 0;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6" dir="rtl">
      {/* هدر */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <Wallet className="size-6 text-primary" />
            کیف پول واحد و گزارش مصرف {clinicName}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            مشاهده مانده اعتبار کلینیک، ریز تراکنش‌های تمام سرویس‌ها (هوش مصنوعی، پیامک، فضای ابری و...) و گزارش مصرف مدل‌ها به تومان
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            nativeButton={false}
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            render={<Link href="/clinic-dashboard/ai-assistant" />}
          >
            <Sparkles className="size-3.5 text-primary" />
            دستیار هوشمند
          </Button>
          <Button
            nativeButton={false}
            size="sm"
            className="gap-1.5 text-xs"
            render={<Link href="/clinic-dashboard/tickets" />}
          >
            <LifeBuoy className="size-3.5" />
            درخواست شارژ کیف پول
          </Button>
        </div>
      </div>

      {isBalanceLow && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              موجودی کیف پول واحد کلینیک شما به پایان رسیده است. برای ادامه استفاده از دستیار هوشمند و سرویس‌های مصرفی، از طریق پشتیبانی درخواست شارژ ثبت کنید.
            </span>
          </div>
          <Button
            nativeButton={false}
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            render={<Link href="/clinic-dashboard/tickets" />}
          >
            ثبت تیکت شارژ
          </Button>
        </div>
      )}

      {/* نوار انتخاب بازه زمانی */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>
            شارژ پیامک فعلی:{" "}
            <strong className="text-foreground tabular-nums">
              {smsBalance.toLocaleString("fa-IR")} عدد
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => navigateWithParams({ days: opt.value })}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                range === opt.value
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ۴ کارت شاخص کلیدی */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          className={`shadow-xs ${
            isBalanceLow
              ? "border-destructive/35 bg-destructive/5"
              : "border-primary/25 bg-primary/5"
          }`}
        >
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                مانده فعلی کیف پول واحد
              </p>
              <p className="text-xl font-extrabold tabular-nums text-foreground">
                <span dir="ltr">{formatToman(walletBalance)}</span>{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                قابل مصرف برای تمامی سرویس‌های پلتفرم
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Wallet className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                مجموع شارژ (در بازه انتخابی)
              </p>
              <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                +{formatToman(summary.totalChargedToman)}{" "}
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
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                مجموع مصرف کل (در بازه انتخابی)
              </p>
              <p className="text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {formatToman(summary.totalDeductedToman)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600">
              <ArrowUpCircle className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="flex items-start justify-between p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                مصرف دستیار هوش مصنوعی
              </p>
              <p className="text-xl font-bold tabular-nums text-foreground">
                {formatToman(summary.aiChargedToman)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                {summary.aiRequestsCount.toLocaleString("fa-IR")} درخواست •{" "}
                {summary.aiTotalTokens.toLocaleString("fa-IR")} توکن
                {audioMinutes > 0
                  ? ` • ${audioMinutes.toLocaleString("fa-IR")} دقیقه صدا`
                  : ""}
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Sparkles className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* تفکیک مصرف بر اساس دسته‌بندی */}
      {categoryBreakdown.length > 0 && (
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold">
              تفکیک هزینه‌های مصرفی بر اساس سرویس
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categoryBreakdown.map((item) => {
                const meta = CATEGORY_META[item.category];
                const Icon = meta.icon;
                return (
                  <div
                    key={item.category}
                    className="flex items-center justify-between rounded-xl border bg-muted/25 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="size-4 text-primary" />
                      <div>
                        <div className="font-semibold">{meta.label}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.count.toLocaleString("fa-IR")} تراکنش
                        </div>
                      </div>
                    </div>
                    <strong className="tabular-nums">
                      {formatToman(item.amountToman)} تومان
                    </strong>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* تب‌ها: گردش کیف پول واحد / ریز مصرف هوش مصنوعی */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          const next = (val as ClinicWalletTabKey) || "transactions";
          setActiveTab(next);
          navigateWithParams({ tab: next });
        }}
        dir="rtl"
        className="w-full space-y-4"
      >
        <TabsList className="rounded-xl border border-border/60 bg-muted/70 p-1 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger value="transactions" className={TAB_TRIGGER_CLASS}>
            <Receipt className="size-4" />
            گردش کیف پول واحد ({transactions.length.toLocaleString("fa-IR")})
          </TabsTrigger>
          <TabsTrigger value="ai-usage" className={TAB_TRIGGER_CLASS}>
            <Cpu className="size-4" />
            ریز مصرف هوش مصنوعی (
            {summary.aiRequestsCount.toLocaleString("fa-IR")})
          </TabsTrigger>
        </TabsList>

        {/* تب ۱: گردش کیف پول واحد */}
        <TabsContent value="transactions" className="space-y-4">
          <Card>
            <CardHeader className="space-y-3 pb-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">
                    تاریخچه تراکنش‌های کیف پول (۶۰ مورد اخیر)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    تمامی شارژها و کسرهای سرویس‌های پلتفرم در این جدول ثبت می‌شوند.
                  </CardDescription>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_FILTERS.map((f) => (
                  <Button
                    key={f.value}
                    type="button"
                    size="sm"
                    variant={
                      selectedCategory === f.value ? "default" : "outline"
                    }
                    className="h-7 rounded-lg px-2.5 text-xs"
                    onClick={() =>
                      navigateWithParams({
                        tab: "transactions",
                        category: f.value,
                      })
                    }
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="text-right">نوع</TableHead>
                      <TableHead className="text-right">سرویس</TableHead>
                      <TableHead className="text-right">شرح تراکنش</TableHead>
                      <TableHead className="text-right">مبلغ (تومان)</TableHead>
                      <TableHead className="text-right">
                        مانده پس از تراکنش
                      </TableHead>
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
                          تراکنشی در این بازه زمانی و دسته‌بندی ثبت نشده است.
                        </TableCell>
                      </TableRow>
                    ) : (
                      transactions.map((tx) => {
                        const isPositive =
                          tx.type === "CHARGE" || tx.type === "REFUND";
                        const meta = CATEGORY_META[tx.category];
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
                                {meta.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-sm">
                              <div className="text-xs font-medium">
                                {tx.title}
                              </div>
                              {tx.description && (
                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                  {tx.description}
                                </div>
                              )}
                            </TableCell>
                            <TableCell
                              className={`text-xs font-semibold tabular-nums ${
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
                              <span dir="ltr">
                                {formatToman(tx.balanceAfter)}
                              </span>{" "}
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
        </TabsContent>

        {/* تب ۲: ریز مصرف هوش مصنوعی به تفکیک مدل و درخواست */}
        <TabsContent value="ai-usage" className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                خلاصه مصرف به تفکیک مدل هوش مصنوعی
              </CardTitle>
              <CardDescription className="text-xs">
                مجموع مصرف توکن، مدت زمان صدا و هزینه تومانی هر مدل در بازه انتخابی
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="text-right">مدل</TableHead>
                      <TableHead className="text-right">نوع</TableHead>
                      <TableHead className="text-right">تعداد درخواست</TableHead>
                      <TableHead className="text-right">
                        حجم مصرف (توکن / صدا)
                      </TableHead>
                      <TableHead className="text-right">
                        هزینه کل (تومان)
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {aiByModel.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="py-8 text-center text-xs text-muted-foreground"
                        >
                          مصرف هوش مصنوعی در این بازه زمانی ثبت نشده است.
                        </TableCell>
                      </TableRow>
                    ) : (
                      aiByModel.map((row) => (
                        <TableRow key={row.key}>
                          <TableCell className="text-xs font-semibold">
                            {row.modelTitle}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="gap-1 text-[11px]"
                            >
                              {row.kind === "STT" ? (
                                <>
                                  <Mic className="size-3" />
                                  صوتی
                                </>
                              ) : (
                                <>
                                  <Sparkles className="size-3" />
                                  تحلیلی
                                </>
                              )}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            {row.requestsCount.toLocaleString("fa-IR")}
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            {row.kind === "STT" && row.totalTokens === 0 ? (
                              <span>
                                {row.audioSeconds.toLocaleString("fa-IR")} ثانیه
                                صدا
                              </span>
                            ) : (
                              <div className="space-y-0.5 text-[11px]">
                                <div>
                                  ورودی:{" "}
                                  {row.uncachedPromptTokens.toLocaleString(
                                    "fa-IR"
                                  )}
                                  {row.cachedPromptTokens > 0
                                    ? ` • کش: ${row.cachedPromptTokens.toLocaleString("fa-IR")}`
                                    : ""}
                                </div>
                                <div className="text-muted-foreground">
                                  خروجی:{" "}
                                  {row.completionTokens.toLocaleString("fa-IR")}
                                  {row.kind === "STT" && row.audioSeconds > 0
                                    ? ` • ${row.audioSeconds.toLocaleString("fa-IR")} ثانیه صدا`
                                    : ""}
                                </div>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-bold tabular-nums">
                            {formatToman(row.chargedAmountToman)} تومان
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
              <CardTitle className="text-base">
                ریز درخواست‌های اخیر دستیار هوشمند (۵۰ مورد آخر)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="text-right">کاربر / حالت</TableHead>
                      <TableHead className="text-right">مدل</TableHead>
                      <TableHead className="text-right">
                        مصرف (توکن / صدا)
                      </TableHead>
                      <TableHead className="text-right">هزینه (تومان)</TableHead>
                      <TableHead className="text-right">تاریخ و ساعت</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentAiLogs.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="py-10 text-center text-xs text-muted-foreground"
                        >
                          هنوز درخواستی در این بازه زمانی ثبت نشده است.
                        </TableCell>
                      </TableRow>
                    ) : (
                      recentAiLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs">
                            <div className="font-semibold">{log.staffName}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {MODE_LABELS[log.mode] || log.mode}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium">
                                {log.modelTitle}
                              </span>
                              {log.wasAborted && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px]"
                                >
                                  متوقف‌شده
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            {log.kind === "STT" && log.totalTokens === 0 ? (
                              <span>
                                {log.audioSeconds.toLocaleString("fa-IR")} ثانیه
                              </span>
                            ) : (
                              <div className="space-y-0.5 text-[11px]">
                                <div>
                                  ورودی:{" "}
                                  {log.uncachedPromptTokens.toLocaleString(
                                    "fa-IR"
                                  )}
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
                          <TableCell className="text-xs font-semibold tabular-nums">
                            {formatToman(log.chargedAmountToman)} تومان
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
        </TabsContent>
      </Tabs>
    </div>
  );
}
