// components/clinic-dashboard/settings/ai-assistant-settings-client.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  SlidersHorizontal,
  Zap,
  ShieldCheck,
  Layers,
  Save,
  Loader2,
  Wallet,
  Check,
  MessageSquare,
  Info,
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
import { Switch } from "@/components/ui/switch";
import { toastManager } from "@/components/ui/toast";
import { updateClinicAiConfigAction } from "@/app/clinic-dashboard/(dashboard)/settings/ai-assistant/actions";
import type {
  AiDomainKey,
  ClinicAiConfig,
  ClinicAiOptimizationMode,
  DomainPackSummary,
} from "@/lib/ai/domain-packs";

export interface DomainCatalogProp {
  coreBaseTokens: number;
  fallbackMetaTokens: number;
  fullModeTokens: number;
  packs: DomainPackSummary[];
}

interface AiAssistantSettingsClientProps {
  clinicName: string;
  initialConfig: ClinicAiConfig;
  catalog: DomainCatalogProp;
}

const MODE_CARDS: Array<{
  mode: ClinicAiOptimizationMode;
  title: string;
  badge: string;
  description: string;
  savingHint: string;
  icon: React.ElementType;
}> = [
  {
    mode: "AUTO",
    title: "هوشمند خودکار",
    badge: "پیشنهادی",
    description:
      "سیستم از روی متن یا صدای کاربر، بخش مرتبط را تشخیص می‌دهد و فقط دستورالعمل و ابزارهای همان بخش را می‌فرستد. دکمه‌های انتخاب بخش هم اختیاری بالای کادر متن در دسترس هستند.",
    savingHint: "صرفه‌جویی ۵۵٪ تا ۷۵٪ در مصرف توکن",
    icon: Zap,
  },
  {
    mode: "MANUAL",
    title: "انتخاب دستی بخش (اقتصادی)",
    badge: "حداکثر کنترل هزینه",
    description:
      "کاربر قبل از ارسال پیام از نوار بالای کادر متن، یک یا چند بخش (مثل پرونده + فاکتور) را روشن می‌کند تا فقط توکن همان بخش‌ها ارسال شود و کش توکن حداکثری بماند.",
    savingHint: "صرفه‌جویی ۶۰٪ تا ۸۰٪ + حداکثر کش توکن",
    icon: SlidersHorizontal,
  },
  {
    mode: "FULL",
    title: "حالت کامل (بدون فیلتر)",
    badge: "سنتی",
    description:
      "تمام ابزارها و قوانین کلینیک در هر درخواست یکجا ارسال می‌شوند. بدون نیاز به انتخاب بخش ولی با بالاترین مصرف توکن ورودی در هر پیام.",
    savingHint: "ارسال کامل همه ابزارها در هر درخواست",
    icon: Layers,
  },
];

const HISTORY_OPTIONS = [2, 4, 6, 8, 10, 12];

export function AiAssistantSettingsClient({
  clinicName,
  initialConfig,
  catalog,
}: AiAssistantSettingsClientProps) {
  const router = useRouter();
  const [config, setConfig] = React.useState<ClinicAiConfig>(initialConfig);
  const [isSaving, setIsSaving] = React.useState(false);

  const isDirty = React.useMemo(
    () => JSON.stringify(config) !== JSON.stringify(initialConfig),
    [config, initialConfig]
  );

  function toggleDefaultDomain(domain: AiDomainKey) {
    setConfig((prev) => {
      const exists = prev.defaultDomains.includes(domain);
      const next = exists
        ? prev.defaultDomains.filter((d) => d !== domain)
        : [...prev.defaultDomains, domain];
      return { ...prev, defaultDomains: next };
    });
  }

  async function handleSave() {
    setIsSaving(true);
    try {
      const res = await updateClinicAiConfigAction(config);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تنظیمات",
          description: res.error,
        });
        return;
      }
      setConfig(res.config);
      toastManager.add({
        type: "success",
        title: "تنظیمات دستیار هوشمند ذخیره شد",
        description:
          "تغییرات بلافاصله روی صفحه دستیار هوشمند کلینیک اعمال شدند.",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  const singlePackAvgTokens = React.useMemo(() => {
    if (catalog.packs.length === 0) return catalog.coreBaseTokens;
    const sum = catalog.packs.reduce((s, p) => s + p.estimatedTokens, 0);
    return Math.round(
      catalog.coreBaseTokens +
        sum / catalog.packs.length +
        (config.allowAutoFallback ? catalog.fallbackMetaTokens : 0)
    );
  }, [catalog, config.allowAutoFallback]);

  const approxSavingPercent =
    catalog.fullModeTokens > 0
      ? Math.max(
          0,
          Math.round(
            ((catalog.fullModeTokens - singlePackAvgTokens) /
              catalog.fullModeTokens) *
              100
          )
        )
      : 0;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6" dir="rtl">
      {/* هدر */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <Sparkles className="size-6 text-primary" />
            تنظیمات دستیار هوشمند {clinicName}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            مدیریت نحوه ارسال ابزارها، کاهش مصرف توکن (تا {approxSavingPercent.toLocaleString("fa-IR")}٪ صرفه‌جویی) و کنترل رفتار نوار انتخاب بخش
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            nativeButton={false}
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            render={<Link href="/clinic-dashboard/wallet" />}
          >
            <Wallet className="size-3.5 text-primary" />
            کیف پول و گزارش مصرف
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            render={<Link href="/clinic-dashboard/ai-assistant" />}
          >
            <Sparkles className="size-3.5 text-primary" />
            ورود به دستیار هوشمند
          </Button>
        </div>
      </div>

      {/* انتخاب حالت بهینه‌سازی مصرف توکن */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            حالت بهینه‌سازی مصرف توکن
          </CardTitle>
          <CardDescription className="text-xs">
            مشخص کنید دستیار در هر پیام کدام بخش از دستورالعمل‌ها و ابزارهای کلینیک را به مدل هوش مصنوعی ارسال کند.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {MODE_CARDS.map((card) => {
              const Icon = card.icon;
              const isSelected = config.optimizationMode === card.mode;
              return (
                <button
                  key={card.mode}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      optimizationMode: card.mode,
                      requireDomainSelection:
                        card.mode === "MANUAL"
                          ? prev.requireDomainSelection
                          : false,
                    }))
                  }
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 text-right transition-colors ${
                    isSelected
                      ? "border-primary bg-primary/5 ring-1 ring-primary/25"
                      : "border-border/70 bg-background hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Icon className="size-4" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-foreground">
                            {card.title}
                          </div>
                          <Badge
                            variant={isSelected ? "default" : "secondary"}
                            className="mt-0.5 text-[10px]"
                          >
                            {card.badge}
                          </Badge>
                        </div>
                      </div>

                      <span
                        className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-transparent"
                        }`}
                      >
                        <Check className="size-3" />
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {card.description}
                    </p>
                  </div>

                  <div className="border-t pt-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {card.savingHint}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* تنظیمات تکمیلی رفتار روتر و حافظه */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-primary" />
            تنظیمات کنترلی و حافظه مکالمه
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {config.optimizationMode === "MANUAL" && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-foreground sm:text-sm">
                  الزام انتخاب بخش قبل از ارسال پیام
                </div>
                <p className="text-xs text-muted-foreground">
                  اگر روشن باشد، کاربر در حالت دستی باید حداقل یک دکمه بخش (مثل «فاکتور» یا «انبار») را قبل از ارسال انتخاب کند. (دستورهای آماده منوی + خودکار بخش مربوطه را می‌فرستند.)
                </p>
              </div>
              <Switch
                checked={config.requireDomainSelection}
                onCheckedChange={(checked) =>
                  setConfig((prev) => ({
                    ...prev,
                    requireDomainSelection: Boolean(checked),
                  }))
                }
              />
            </div>
          )}

          {config.optimizationMode !== "FULL" && (
            <>
              <div className="flex items-center justify-between gap-4 rounded-xl border p-3.5">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground sm:text-sm">
                    باز کردن خودکار بخش کمکی (شبکه ایمنی Fallback)
                  </div>
                  <p className="text-xs text-muted-foreground">
                    اگر کاربر فقط «پرونده» را انتخاب کرده ولی وسط گفتگو درباره «انبار» یا «گزارش» پرسید، دستیار با یک ابزار سبک (~
                    {catalog.fallbackMetaTokens.toLocaleString("fa-IR")} توکن) بخش لازم را خودش باز می‌کند. اگر خاموش باشد، صرفاً به کاربر می‌گوید دکمه بخش مربوطه را روشن کند.
                  </p>
                </div>
                <Switch
                  checked={config.allowAutoFallback}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      allowAutoFallback: Boolean(checked),
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border p-3.5">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground sm:text-sm">
                    نمایش برآورد توکن روی دکمه‌های انتخاب بخش
                  </div>
                  <p className="text-xs text-muted-foreground">
                    وزن تقریبی توکن هر بخش و جمع زنده توکن پایه قبل از ارسال در صفحه دستیار نمایش داده شود.
                  </p>
                </div>
                <Switch
                  checked={config.showTokenEstimates}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      showTokenEstimates: Boolean(checked),
                    }))
                  }
                />
              </div>

              <div className="space-y-2.5 rounded-xl border p-3.5">
                <div>
                  <div className="text-xs font-semibold text-foreground sm:text-sm">
                    بخش‌های پیش‌فرض روشن هنگام باز کردن صفحه دستیار (اختیاری)
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    اگر منشی‌های شما بیشتر با بخش خاصی (مثلاً پرونده و فاکتور) کار می‌کنند، می‌توانید آن را از ابتدا روشن بگذارید تا نیاز به کلیک تکراری نباشد.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {catalog.packs.map((pack) => {
                    const active = config.defaultDomains.includes(pack.key);
                    return (
                      <Button
                        key={pack.key}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => toggleDefaultDomain(pack.key)}
                        className="h-8 gap-1.5 rounded-lg text-xs"
                      >
                        {active && <Check className="size-3.5" />}
                        <span>{pack.title}</span>
                        <span className="text-[10px] opacity-80 tabular-nums">
                          (~{pack.estimatedTokens.toLocaleString("fa-IR")})
                        </span>
                      </Button>
                    );
                  })}
                  {config.defaultDomains.length > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, defaultDomains: [] }))
                      }
                      className="h-8 text-xs text-muted-foreground"
                    >
                      پاک کردن پیش‌فرض‌ها
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* حافظه تاریخچه گفتگو */}
          <div className="flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground sm:text-sm">
                <MessageSquare className="size-4 text-primary" />
                حافظه پیام‌های قبلی در هر گفتگو
              </div>
              <p className="text-xs text-muted-foreground">
                تعداد پیام‌های اخیر ارسالی به هوش مصنوعی برای حفظ پیوستگی مکالمه (عدد کمتر = مصرف توکن کمتر؛ مقدار پیشنهادی ۶ پیام).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
              {HISTORY_OPTIONS.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, maxHistoryMessages: num }))
                  }
                  className={`rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                    config.maxHistoryMessages === num
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {num.toLocaleString("fa-IR")} پیام
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* جدول شفاف وزن توکن هر پکیج */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="size-4 text-primary" />
            مقایسه وزن تقریبی توکن هر بخش (پیش از کش)
          </CardTitle>
          <CardDescription className="text-xs">
            هسته پایه مشترک: ~
            {catalog.coreBaseTokens.toLocaleString("fa-IR")} توکن • حالت کامل
            (ارسال همه بخش‌ها با هم): ~
            {catalog.fullModeTokens.toLocaleString("fa-IR")} توکن در هر مرحله پردازش
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {catalog.packs.map((pack) => {
              const totalWithCore =
                catalog.coreBaseTokens + pack.estimatedTokens;
              const savingPct =
                catalog.fullModeTokens > 0
                  ? Math.max(
                      0,
                      Math.round(
                        ((catalog.fullModeTokens - totalWithCore) /
                          catalog.fullModeTokens) *
                          100
                      )
                    )
                  : 0;

              return (
                <div
                  key={pack.key}
                  className="flex flex-col justify-between gap-2 rounded-xl border bg-muted/20 p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{pack.title}</span>
                      <Badge variant="secondary" className="text-[11px] tabular-nums">
                        ~{pack.estimatedTokens.toLocaleString("fa-IR")} توکن
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {pack.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {pack.toolsCount.toLocaleString("fa-IR")} ابزار تخصصی
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      حدود {savingPct.toLocaleString("fa-IR")}٪ صرفه‌جویی نسبت به حالت کامل
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* دکمه ذخیره */}
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          onClick={handleSave}
          disabled={isSaving || !isDirty}
          className="gap-2"
        >
          {isSaving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          ذخیره تنظیمات دستیار هوشمند
        </Button>
      </div>
    </div>
  );
}
