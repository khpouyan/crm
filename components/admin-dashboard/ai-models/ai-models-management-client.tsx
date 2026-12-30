// components/admin-dashboard/ai-models/ai-models-management-client.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Cpu,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  DollarSign,
  Server,
  Sparkles,
  Mic,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  BarChart3,
  PlugZap,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/ui/responsive-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toastManager } from "@/components/ui/toast";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  upsertAiProviderAction,
  deleteAiProviderAction,
  testAiProviderConnectionAction,
  upsertAiModelAction,
  toggleAiModelActiveAction,
  deleteAiModelAction,
  refreshExchangeRateByAdminAction,
  updateExchangeRateSettingsByAdminAction,
} from "@/app/admin-dashboard/(dashboard)/ai-models/actions";
import type { ProviderConnectionTestResult } from "@/lib/ai/providers";
import {
  AiUsageReportTab,
  type AdminAiUsageReportData,
} from "./ai-usage-report-tab";

export interface AdminAiProviderItem {
  id: string;
  key: string;
  title: string;
  adapterType: "OPENAI_COMPATIBLE" | "ANTHROPIC" | "GEMINI_NATIVE";
  baseUrl: string | null;
  apiKeyEnvName: string | null;
  defaultHeadersJson: string;
  commissionPercent: number;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  notes: string | null;
  modelsCount: number;
  isEnvConfigured: boolean;
  isBaseUrlConfigured: boolean;
}

export interface AdminAiModelItem {
  id: string;
  providerId: string | null;
  provider: string;
  providerTitle: string;
  providerCommissionPercent: number;
  providerIsActive: boolean;
  modelKey: string;
  title: string;
  kind: "LLM" | "STT";
  pricingUnit: "PER_1M_TOKENS" | "PER_MINUTE";
  inputPriceUsd: number;
  cachedInputPriceUsd: number;
  outputPriceUsd: number;
  commissionOverridePercent: number | null;
  markupPercent: number;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  description: string | null;
}

export interface AdminExchangeRateItem {
  usdToToman: number;
  effectiveRate: number;
  manualOverride: number | null;
  useManualOverride: boolean;
  source: string;
  providerUpdatedAt: string | null;
  lastFetchedAt: string | null;
  lastError: string | null;
  isStale: boolean;
}

interface AiModelsManagementClientProps {
  initialProviders: AdminAiProviderItem[];
  initialModels: AdminAiModelItem[];
  initialRate: AdminExchangeRateItem;
  initialTab?: "models" | "providers" | "usage";
  usageReport: AdminAiUsageReportData;
}

const KIND_OPTIONS = [
  { value: "LLM", label: "تحلیلی / متنی (LLM)" },
  { value: "STT", label: "صوتی / تبدیل گفتار به متن (STT)" },
];

const PRICING_UNIT_OPTIONS = [
  { value: "PER_1M_TOKENS", label: "بر اساس هر ۱ میلیون توکن" },
  { value: "PER_MINUTE", label: "بر اساس هر دقیقه صدا" },
];

const ADAPTER_OPTIONS = [
  {
    value: "OPENAI_COMPATIBLE",
    label: "OpenAI-Compatible (لیارا، OpenAI، OpenRouter، AvalAI، محلی)",
  },
  { value: "ANTHROPIC", label: "Anthropic Native (رزرو برای آینده)" },
  { value: "GEMINI_NATIVE", label: "Gemini Native (رزرو برای آینده)" },
];

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs";

function parseNum(raw: string): number {
  const num = Number(normalizePersianDigits(raw).replace(/,/g, "").trim());
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function formatUsd(val: number): string {
  if (val === 0) return "$0";
  if (val < 0.001) return `$${val.toFixed(6)}`;
  if (val < 0.1) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(3).replace(/\.?0+$/, "")}`;
}

function formatTehranDateTime(iso: string | null): string {
  if (!iso) return "ثبت نشده";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "نامعتبر";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(dt);
}

function computePreview(params: {
  pricingUnit: "PER_1M_TOKENS" | "PER_MINUTE";
  inputPriceUsd: number;
  cachedInputPriceUsd: number;
  outputPriceUsd: number;
  commissionPercent: number;
  markupPercent: number;
  usdToToman: number;
}) {
  const baseUsd =
    params.pricingUnit === "PER_MINUTE"
      ? params.inputPriceUsd
      : (10_000 / 1_000_000) * params.inputPriceUsd +
        (5_000 / 1_000_000) * params.cachedInputPriceUsd +
        (1_000 / 1_000_000) * params.outputPriceUsd;
  const commUsd = baseUsd * (Math.max(0, params.commissionPercent) / 100);
  const providerTotalUsd = baseUsd + commUsd;
  const rawProviderTotalToman = providerTotalUsd * params.usdToToman;
  const providerTotalToman = Math.ceil(
    Math.round(rawProviderTotalToman * 1_000_000) / 1_000_000
  );
  const clinicToman = Math.ceil(
    Math.round(
      rawProviderTotalToman *
        (1 + Math.max(0, params.markupPercent) / 100) *
        1_000_000
    ) / 1_000_000
  );
  return { baseUsd, commUsd, providerTotalUsd, providerTotalToman, clinicToman };
}

export function AiModelsManagementClient({
  initialProviders,
  initialModels,
  initialRate,
  initialTab = "models",
  usageReport,
}: AiModelsManagementClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<
    "models" | "providers" | "usage"
  >(initialTab);
  const [rate, setRate] = React.useState<AdminExchangeRateItem>(initialRate);
  const [useManualRate, setUseManualRate] = React.useState(
    initialRate.useManualOverride
  );
  const [manualRateInput, setManualRateInput] = React.useState(
    initialRate.manualOverride ? String(initialRate.manualOverride) : ""
  );
  const [isRefreshingRate, setIsRefreshingRate] = React.useState(false);
  const [isSavingRate, setIsSavingRate] = React.useState(false);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // استیت مودال مدل
  const [modelDialogOpen, setModelDialogOpen] = React.useState(false);
  const [editingModel, setEditingModel] = React.useState<AdminAiModelItem | null>(
    null
  );
  const [mProviderId, setMProviderId] = React.useState(
    initialProviders[0]?.id ?? ""
  );
  const [mModelKey, setMModelKey] = React.useState("");
  const [mTitle, setMTitle] = React.useState("");
  const [mKind, setMKind] = React.useState<"LLM" | "STT">("LLM");
  const [mPricingUnit, setMPricingUnit] = React.useState<
    "PER_1M_TOKENS" | "PER_MINUTE"
  >("PER_1M_TOKENS");
  const [mInputUsd, setMInputUsd] = React.useState("0.15");
  const [mCachedUsd, setMCachedUsd] = React.useState("0.075");
  const [mOutputUsd, setMOutputUsd] = React.useState("0.60");
  const [mCommOverride, setMCommOverride] = React.useState("");
  const [mMarkup, setMMarkup] = React.useState("35");
  const [mSortOrder, setMSortOrder] = React.useState("0");
  const [mIsActive, setMIsActive] = React.useState(true);
  const [mIsDefault, setMIsDefault] = React.useState(false);
  const [mDescription, setMDescription] = React.useState("");
  const [isSavingModel, setIsSavingModel] = React.useState(false);

  // استیت مودال پروایدر
  const [providerDialogOpen, setProviderDialogOpen] = React.useState(false);
  const [editingProvider, setEditingProvider] =
    React.useState<AdminAiProviderItem | null>(null);
  const [pKey, setPKey] = React.useState("");
  const [pTitle, setPTitle] = React.useState("");
  const [pAdapter, setPAdapter] = React.useState<
    "OPENAI_COMPATIBLE" | "ANTHROPIC" | "GEMINI_NATIVE"
  >("OPENAI_COMPATIBLE");
  const [pBaseUrl, setPBaseUrl] = React.useState("");
  const [pApiKeyEnv, setPApiKeyEnv] = React.useState("");
  const [pHeadersJson, setPHeadersJson] = React.useState("{}");
  const [pCommission, setPCommission] = React.useState("0");
  const [pSortOrder, setPSortOrder] = React.useState("0");
  const [pIsActive, setPIsActive] = React.useState(true);
  const [pIsDefault, setPIsDefault] = React.useState(false);
  const [pNotes, setPNotes] = React.useState("");
  const [isSavingProvider, setIsSavingProvider] = React.useState(false);

  // حذف
  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: "model" | "provider";
    id: string;
    label: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  // تست اتصال پروایدر
  const [testingProviderId, setTestingProviderId] = React.useState<
    string | null
  >(null);
  const [providerTestResults, setProviderTestResults] = React.useState<
    Record<string, ProviderConnectionTestResult>
  >({});

  async function handleTestProviderConnection(provider: AdminAiProviderItem) {
    setTestingProviderId(provider.id);
    try {
      const res = await testAiProviderConnectionAction(provider.id);
      if (!res.success) {
        const failedResult: ProviderConnectionTestResult = {
          ok: false,
          latencyMs: 0,
          message: res.error || "خطا در اجرای تست اتصال.",
        };
        setProviderTestResults((prev) => ({
          ...prev,
          [provider.id]: failedResult,
        }));
        toastManager.add({
          type: "error",
          title: `تست اتصال ${provider.title} ناموفق بود`,
          description: res.error,
        });
        return;
      }

      setProviderTestResults((prev) => ({
        ...prev,
        [provider.id]: res.result,
      }));

      toastManager.add({
        type: res.result.ok ? "success" : "error",
        title: res.result.ok
          ? `اتصال به ${provider.title} برقرار است`
          : `اتصال به ${provider.title} ناموفق بود`,
        description: res.result.message,
      });
    } finally {
      setTestingProviderId(null);
    }
  }
  const providerSelectOptions = React.useMemo(
    () =>
      initialProviders.map((p) => ({
        value: p.id,
        label: `${p.title} (کمیسیون: ${p.commissionPercent.toLocaleString("fa-IR")}٪)`,
      })),
    [initialProviders]
  );

  const selectedModalProvider = React.useMemo(
    () => initialProviders.find((p) => p.id === mProviderId),
    [initialProviders, mProviderId]
  );

  const modalPreview = React.useMemo(() => {
    const effectiveComm =
      mCommOverride.trim() !== ""
        ? parseNum(mCommOverride)
        : selectedModalProvider?.commissionPercent ?? 0;

    return computePreview({
      pricingUnit: mPricingUnit,
      inputPriceUsd: parseNum(mInputUsd),
      cachedInputPriceUsd: parseNum(mCachedUsd),
      outputPriceUsd: parseNum(mOutputUsd),
      commissionPercent: effectiveComm,
      markupPercent: parseNum(mMarkup),
      usdToToman: rate.effectiveRate,
    });
  }, [
    mPricingUnit,
    mInputUsd,
    mCachedUsd,
    mOutputUsd,
    mCommOverride,
    mMarkup,
    selectedModalProvider,
    rate.effectiveRate,
  ]);

  function openNewModelModal() {
    const defaultProv =
      initialProviders.find((p) => p.isDefault) ?? initialProviders[0];
    setEditingModel(null);
    setMProviderId(defaultProv?.id ?? "");
    setMModelKey("");
    setMTitle("");
    setMKind("LLM");
    setMPricingUnit("PER_1M_TOKENS");
    setMInputUsd("0.15");
    setMCachedUsd("0.075");
    setMOutputUsd("0.60");
    setMCommOverride("");
    setMMarkup("35");
    setMSortOrder(String(initialModels.length + 1));
    setMIsActive(true);
    setMIsDefault(false);
    setMDescription("");
    setModelDialogOpen(true);
  }

  function openEditModelModal(m: AdminAiModelItem) {
    setEditingModel(m);
    setMProviderId(m.providerId ?? initialProviders[0]?.id ?? "");
    setMModelKey(m.modelKey);
    setMTitle(m.title);
    setMKind(m.kind);
    setMPricingUnit(m.pricingUnit);
    setMInputUsd(String(m.inputPriceUsd));
    setMCachedUsd(String(m.cachedInputPriceUsd));
    setMOutputUsd(String(m.outputPriceUsd));
    setMCommOverride(
      m.commissionOverridePercent !== null &&
        m.commissionOverridePercent !== undefined
        ? String(m.commissionOverridePercent)
        : ""
    );
    setMMarkup(String(m.markupPercent));
    setMSortOrder(String(m.sortOrder));
    setMIsActive(m.isActive);
    setMIsDefault(m.isDefault);
    setMDescription(m.description ?? "");
    setModelDialogOpen(true);
  }

  function openNewProviderModal() {
    setEditingProvider(null);
    setPKey("");
    setPTitle("");
    setPAdapter("OPENAI_COMPATIBLE");
    setPBaseUrl("");
    setPApiKeyEnv("");
    setPHeadersJson("{}");
    setPCommission("0");
    setPSortOrder(String(initialProviders.length + 1));
    setPIsActive(true);
    setPIsDefault(false);
    setPNotes("");
    setProviderDialogOpen(true);
  }

  function openEditProviderModal(p: AdminAiProviderItem) {
    setEditingProvider(p);
    setPKey(p.key);
    setPTitle(p.title);
    setPAdapter(p.adapterType);
    setPBaseUrl(p.baseUrl ?? "");
    setPApiKeyEnv(p.apiKeyEnvName ?? "");
    setPHeadersJson(p.defaultHeadersJson || "{}");
    setPCommission(String(p.commissionPercent));
    setPSortOrder(String(p.sortOrder));
    setPIsActive(p.isActive);
    setPIsDefault(p.isDefault);
    setPNotes(p.notes ?? "");
    setProviderDialogOpen(true);
  }

  async function handleRefreshRate() {
    setIsRefreshingRate(true);
    try {
      const res = await refreshExchangeRateByAdminAction();
      if (!res.success || !res.snapshot) {
        toastManager.add({
          type: "error",
          title: "خطا در به‌روزرسانی نرخ دلار",
          description: res.error || "ارتباط با سرویس ارزدیجیتال برقرار نشد.",
        });
        return;
      }
      setRate(res.snapshot);
      toastManager.add({
        type: "success",
        title: "نرخ دلار بررسی شد",
        description: res.snapshot.lastError
          ? res.snapshot.lastError
          : `نرخ فعلی: ${res.snapshot.effectiveRate.toLocaleString("fa-IR")} تومان`,
      });
      router.refresh();
    } finally {
      setIsRefreshingRate(false);
    }
  }

  async function handleSaveRateSettings() {
    setIsSavingRate(true);
    try {
      const res = await updateExchangeRateSettingsByAdminAction({
        useManualOverride: useManualRate,
        manualOverride: manualRateInput,
      });
      if (!res.success || !res.snapshot) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره نرخ ارز",
          description: res.error,
        });
        return;
      }
      setRate(res.snapshot);
      toastManager.add({
        type: "success",
        title: "تنظیمات نرخ ارز ذخیره شد",
        description: `نرخ مؤثر: ${res.snapshot.effectiveRate.toLocaleString("fa-IR")} تومان`,
      });
      router.refresh();
    } finally {
      setIsSavingRate(false);
    }
  }

  async function handleSaveModel(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingModel(true);
    try {
      const res = await upsertAiModelAction({
        id: editingModel?.id,
        providerId: mProviderId,
        modelKey: mModelKey,
        title: mTitle,
        kind: mKind,
        pricingUnit: mPricingUnit,
        inputPriceUsd: mInputUsd,
        cachedInputPriceUsd: mCachedUsd,
        outputPriceUsd: mOutputUsd,
        commissionOverridePercent: mCommOverride,
        markupPercent: mMarkup,
        isActive: mIsActive,
        isDefault: mIsDefault,
        sortOrder: mSortOrder,
        description: mDescription,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره مدل",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: editingModel ? "مدل ویرایش شد" : "مدل جدید ثبت شد",
      });
      setModelDialogOpen(false);
      router.refresh();
    } finally {
      setIsSavingModel(false);
    }
  }

  async function handleSaveProvider(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingProvider(true);
    try {
      const res = await upsertAiProviderAction({
        id: editingProvider?.id,
        key: pKey,
        title: pTitle,
        adapterType: pAdapter,
        baseUrl: pBaseUrl,
        apiKeyEnvName: pApiKeyEnv,
        defaultHeadersJson: pHeadersJson,
        commissionPercent: pCommission,
        isActive: pIsActive,
        isDefault: pIsDefault,
        sortOrder: pSortOrder,
        notes: pNotes,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره پروایدر",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: editingProvider ? "پروایدر ویرایش شد" : "پروایدر جدید ثبت شد",
      });
      if (editingProvider?.id) {
        setProviderTestResults((prev) => {
          const next = { ...prev };
          delete next[editingProvider.id];
          return next;
        });
      }
      setProviderDialogOpen(false);
      router.refresh();
    } finally {
      setIsSavingProvider(false);
    }
  }

  async function handleToggleModel(modelId: string, next: boolean) {
    const res = await toggleAiModelActiveAction(modelId, next);
    if (!res.success) {
      toastManager.add({
        type: "error",
        title: "خطا در تغییر وضعیت",
        description: res.error,
      });
      return;
    }
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res =
        deleteTarget.kind === "model"
          ? await deleteAiModelAction(deleteTarget.id)
          : await deleteAiProviderAction(deleteTarget.id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "حذف انجام نشد",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "با موفقیت حذف شد",
      });
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6" dir="rtl">
      {/* هدر */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <Cpu className="size-6 text-primary" />
            مدل‌ها، تعرفه‌ها و پروایدرهای هوش مصنوعی
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            ثبت دستی مدل‌های تحلیلی و صوتی با نرخ دلاری توکن ورودی، کش و خروجی + کمیسیون پروایدر و گزارش دقیق مصرف و سود
          </p>
        </div>
      </div>

      {/* کارت نرخ دلار (کش ساعتی ارزدیجیتال + نرخ دستی پشتیبان) */}
      <Card className="border-primary/25 bg-primary/5 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <DollarSign className="size-4 text-primary" />
                نرخ تبدیل دلار به تومان (مبنای محاسبه هزینه کلینیک‌ها)
              </CardTitle>
              <CardDescription className="text-xs">
                منبع خودکار: API ارزدیجیتال (به‌روزرسانی حداکثر هر ۱ ساعت یک‌بار) • آخرین واکشی:{" "}
                {formatTehranDateTime(rate.lastFetchedAt)}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="px-3 py-1 text-sm font-bold tabular-nums">
                {rate.effectiveRate.toLocaleString("fa-IR")} تومان
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRefreshingRate}
                onClick={handleRefreshRate}
                className="gap-1.5 text-xs"
              >
                <RefreshCw
                  className={`size-3.5 ${isRefreshingRate ? "animate-spin" : ""}`}
                />
                به‌روزرسانی دستی
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {rate.lastError && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              <AlertCircle className="size-4 shrink-0" />
              <span>{rate.lastError}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-xl border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Switch
                checked={useManualRate}
                onCheckedChange={(v) => setUseManualRate(Boolean(v))}
              />
              <span className="text-xs font-medium">
                استفاده از نرخ دستی ثابت به‌جای API ارزدیجیتال
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Input
                dir="ltr"
                type="text"
                inputMode="numeric"
                disabled={!useManualRate}
                value={manualRateInput}
                onChange={(e) => setManualRateInput(e.target.value)}
                placeholder="مثلاً 95000"
                className="h-8 w-36 font-mono text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isSavingRate}
                onClick={handleSaveRateSettings}
                className="h-8 gap-1 text-xs"
              >
                {isSavingRate ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                ذخیره نرخ
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* تب‌ها: مدل‌ها / پروایدرها / گزارش مصرف و سود */}
      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab((v as "models" | "providers" | "usage") || "models")
        }
        dir="rtl"
        className="w-full space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="rounded-xl border border-border/60 bg-muted/70 p-1 [&_[data-slot=tabs-indicator]]:hidden">
            <TabsTrigger value="models" className={TAB_TRIGGER_CLASS}>
              <Sparkles className="size-4" />
              مدل‌ها و تعرفه‌ها ({initialModels.length.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="providers" className={TAB_TRIGGER_CLASS}>
              <Server className="size-4" />
              پروایدرهای API ({initialProviders.length.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="usage" className={TAB_TRIGGER_CLASS}>
              <BarChart3 className="size-4" />
              گزارش مصرف و سود (
              {usageReport.summary.requestsCount.toLocaleString("fa-IR")})
            </TabsTrigger>
          </TabsList>

          {activeTab !== "usage" && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openNewProviderModal}
                className="gap-1.5 text-xs"
              >
                <Server className="size-3.5" />
                افزودن پروایدر
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={openNewModelModal}
                disabled={initialProviders.length === 0}
                className="gap-1.5 text-xs"
              >
                <Plus className="size-4" />
                افزودن مدل جدید
              </Button>
            </div>
          )}
        </div>

        {/* تب ۱: جدول مدل‌ها */}
        <TabsContent value="models">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                کاتالوگ مدل‌های صوتی (STT) و تحلیلی (LLM)
              </CardTitle>
              <CardDescription className="text-xs">
                هزینه نمونه برای مدل‌های توکنی بر اساس ۱۰هزار ورودی عادی + ۵هزار کش + ۱هزار خروجی، و برای مدل‌های دقیقه‌ای بر اساس ۱ دقیقه صدا محاسبه شده است.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="text-right">مدل / شناسه</TableHead>
                      <TableHead className="text-right">نوع</TableHead>
                      <TableHead className="text-right">پروایدر / کمیسیون</TableHead>
                      <TableHead className="text-right">تعرفه دلاری (ورودی / کش / خروجی)</TableHead>
                      <TableHead className="text-right">سود پلتفرم</TableHead>
                      <TableHead className="text-right">برآورد نمونه (تومان)</TableHead>
                      <TableHead className="text-right">فعال</TableHead>
                      <TableHead className="w-24 text-left">عملیات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialModels.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={8}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          هنوز مدلی تعریف نشده است. روی «افزودن مدل جدید» کلیک کنید.
                        </TableCell>
                      </TableRow>
                    ) : (
                      initialModels.map((m) => {
                        const effComm =
                          m.commissionOverridePercent ??
                          m.providerCommissionPercent;
                        const sample = computePreview({
                          pricingUnit: m.pricingUnit,
                          inputPriceUsd: m.inputPriceUsd,
                          cachedInputPriceUsd: m.cachedInputPriceUsd,
                          outputPriceUsd: m.outputPriceUsd,
                          commissionPercent: effComm,
                          markupPercent: m.markupPercent,
                          usdToToman: rate.effectiveRate,
                        });
                        return (
                          <TableRow key={m.id}>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                                <span>{m.title}</span>
                                {m.isDefault && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    پیش‌فرض
                                  </Badge>
                                )}
                              </div>
                              <div
                                dir="ltr"
                                className="mt-0.5 text-right font-mono text-[11px] text-muted-foreground"
                              >
                                {m.modelKey}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="gap-1 text-[11px]">
                                {m.kind === "STT" ? (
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
                            <TableCell className="text-xs">
                              <div className="font-medium">{m.providerTitle}</div>
                              <div className="text-[11px] text-muted-foreground">
                                کمیسیون: {effComm.toLocaleString("fa-IR")}٪
                                {m.commissionOverridePercent !== null
                                  ? " (اختصاصی)"
                                  : ""}
                              </div>
                              {!m.providerIsActive && (
                                <Badge variant="destructive" className="mt-1 text-[10px]">
                                  پروایدر غیرفعال
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-xs" dir="ltr">
                              {m.pricingUnit === "PER_MINUTE" ? (
                                <span>{formatUsd(m.inputPriceUsd)} / min</span>
                              ) : (
                                <div className="space-y-0.5 text-right">
                                  <div>In: {formatUsd(m.inputPriceUsd)}</div>
                                  <div className="text-sky-600 dark:text-sky-400">
                                    Cache: {formatUsd(m.cachedInputPriceUsd)}
                                  </div>
                                  <div>Out: {formatUsd(m.outputPriceUsd)}</div>
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs tabular-nums">
                              {m.markupPercent.toLocaleString("fa-IR")}٪
                            </TableCell>
                            <TableCell className="text-xs tabular-nums">
                              <div>
                                پروایدر:{" "}
                                <strong>
                                  {sample.providerTotalToman.toLocaleString("fa-IR")}
                                </strong>
                              </div>
                              <div className="text-emerald-600 dark:text-emerald-400">
                                کلینیک:{" "}
                                <strong>
                                  {sample.clinicToman.toLocaleString("fa-IR")}
                                </strong>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Switch
                                checked={m.isActive}
                                onCheckedChange={(next) =>
                                  handleToggleModel(m.id, Boolean(next))
                                }
                              />
                            </TableCell>
                            <TableCell className="text-left">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-8"
                                  onClick={() => openEditModelModal(m)}
                                  title="ویرایش مدل"
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 text-destructive hover:text-destructive"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: "model",
                                      id: m.id,
                                      label: m.title,
                                    })
                                  }
                                  title="حذف مدل"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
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

        {/* تب ۲: پروایدرهای API */}
        <TabsContent value="providers">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                پروایدرهای API (قابل تعویض بدون تغییر کد)
              </CardTitle>
              <CardDescription className="text-xs">
                برای امنیت، کلیدهای واقعی فقط در فایل{" "}
                <code className="font-mono">.env</code> سرور ذخیره می‌شوند و اینجا فقط نام متغیر محیطی (مثل{" "}
                <code className="font-mono">LIARA_API_KEY</code> یا{" "}
                <code className="font-mono">OPENROUTER_API_KEY</code>) ثبت می‌گردد. برای بررسی صحت کلید، آدرس و خطاهای احتمالی از دکمه «تست اتصال» استفاده کنید.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {initialProviders.map((p) => {
                  const testResult = providerTestResults[p.id];
                  const isTesting = testingProviderId === p.id;

                  return (
                    <Card
                      key={p.id}
                      className={`border ${
                        p.isActive
                          ? "border-border/70 bg-card"
                          : "border-dashed bg-muted/20 opacity-85"
                      }`}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                              <span>{p.title}</span>
                              {p.isDefault && (
                                <Badge className="text-[10px]">پیش‌فرض</Badge>
                              )}
                            </CardTitle>
                            <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                              {p.key} • {p.adapterType}
                            </div>
                          </div>
                          <Badge
                            variant={p.isActive ? "secondary" : "outline"}
                            className="text-[10px]"
                          >
                            {p.isActive ? "فعال" : "غیرفعال"}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-1.5">
                          <span className="text-muted-foreground">
                            کمیسیون پروایدر:
                          </span>
                          <strong className="tabular-nums">
                            {p.commissionPercent.toLocaleString("fa-IR")}٪
                          </strong>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            متغیر محیطی کلید:
                          </span>
                          <span className="flex items-center gap-1 font-mono text-[11px]">
                            {p.isEnvConfigured ? (
                              <CheckCircle2 className="size-3.5 text-emerald-600" />
                            ) : (
                              <AlertCircle className="size-3.5 text-amber-500" />
                            )}
                            {p.apiKeyEnvName || "—"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            Base URL:
                          </span>
                          <span
                            dir="ltr"
                            className="max-w-[180px] truncate font-mono text-[11px]"
                          >
                            {p.baseUrl ||
                              (p.isBaseUrlConfigured ? "از env" : "پیش‌فرض SDK")}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            مدل‌های متصل:
                          </span>
                          <strong>
                            {p.modelsCount.toLocaleString("fa-IR")} مدل
                          </strong>
                        </div>

                        {p.notes && (
                          <p className="border-t pt-2 text-[11px] text-muted-foreground">
                            {p.notes}
                          </p>
                        )}

                        {/* نمایش نتیجه تست اتصال زنده + خطاها و راهنمای رفع مشکل */}
                        {testResult && (
                          <div
                            className={`space-y-1.5 rounded-xl border p-2.5 text-[11px] ${
                              testResult.ok
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                                : "border-destructive/40 bg-destructive/10 text-destructive"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-1.5 font-semibold">
                                {testResult.ok ? (
                                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                                )}
                                <span>{testResult.message}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setProviderTestResults((prev) => {
                                    const next = { ...prev };
                                    delete next[p.id];
                                    return next;
                                  })
                                }
                                className="rounded p-0.5 opacity-70 hover:opacity-100"
                                title="بستن نتیجه تست"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] opacity-90">
                              {typeof testResult.statusCode === "number" && (
                                <Badge
                                  variant="outline"
                                  className="h-4 px-1.5 font-mono text-[10px]"
                                  dir="ltr"
                                >
                                  HTTP {testResult.statusCode}
                                </Badge>
                              )}
                              {testResult.latencyMs > 0 && (
                                <Badge
                                  variant="outline"
                                  className="h-4 px-1.5 font-mono text-[10px]"
                                  dir="ltr"
                                >
                                  {testResult.latencyMs} ms
                                </Badge>
                              )}
                            </div>

                            {testResult.hint && (
                              <p className="leading-relaxed text-foreground/85">
                                <strong>راهنما:</strong> {testResult.hint}
                              </p>
                            )}

                            {testResult.technicalError && (
                              <div
                                dir="ltr"
                                className="max-h-24 overflow-auto break-all rounded-lg bg-background/80 p-2 font-mono text-[10px] text-foreground"
                              >
                                {testResult.technicalError}
                              </div>
                            )}

                            {testResult.endpointTested && (
                              <div
                                dir="ltr"
                                className="truncate font-mono text-[10px] opacity-75"
                                title={testResult.endpointTested}
                              >
                                {testResult.endpointTested}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t pt-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={isTesting}
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => handleTestProviderConnection(p)}
                          >
                            {isTesting ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <PlugZap className="size-3.5 text-primary" />
                            )}
                            {isTesting ? "در حال تست..." : "تست اتصال"}
                          </Button>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 gap-1 text-xs"
                              onClick={() => openEditProviderModal(p)}
                            >
                              <Pencil className="size-3" />
                              ویرایش
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="size-8 text-destructive hover:text-destructive"
                              disabled={p.modelsCount > 0}
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "provider",
                                  id: p.id,
                                  label: p.title,
                                })
                              }
                              title={
                                p.modelsCount > 0
                                  ? "ابتدا مدل‌های متصل را جابه‌جا کنید"
                                  : "حذف پروایدر"
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* تب ۳: گزارش مصرف و سود هوش مصنوعی */}
        <TabsContent value="usage">
          <AiUsageReportTab report={usageReport} />
        </TabsContent>
      </Tabs>

      {/* مودال افزودن / ویرایش مدل */}
      <ResponsiveDialog
        open={modelDialogOpen}
        onOpenChange={(next) => !isSavingModel && setModelDialogOpen(next)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-xl" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editingModel ? "ویرایش مدل و تعرفه" : "افزودن مدل هوش مصنوعی"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              شناسه مدل و تعرفه‌های دلاری (ورودی، کش، خروجی) را دقیق وارد کنید. کمیسیون پروایدر به‌صورت خودکار روی قیمت دلاری اعمال می‌شود.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSaveModel} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-5">
                <FieldGroup>
                  <Field>
                    <FieldLabel>پروایدر API *</FieldLabel>
                    <Select
                      value={mProviderId}
                      items={providerSelectOptions}
                      onValueChange={(v) => v && setMProviderId(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="انتخاب پروایدر..." />
                      </SelectTrigger>
                      <SelectContent>
                        {providerSelectOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>نام نمایشی مدل *</FieldLabel>
                      <Input
                        required
                        value={mTitle}
                        onChange={(e) => setMTitle(e.target.value)}
                        placeholder="مثلاً: GPT-4o Mini"
                      />
                    </Field>
                    <Field>
                      <FieldLabel>شناسه فنی مدل (Model Key) *</FieldLabel>
                      <Input
                        required
                        dir="ltr"
                        className="font-mono"
                        value={mModelKey}
                        onChange={(e) => setMModelKey(e.target.value)}
                        placeholder="openai/gpt-4o-mini"
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>نوع کاربرد</FieldLabel>
                      <Select
                        value={mKind}
                        items={KIND_OPTIONS}
                        onValueChange={(v) =>
                          v && setMKind(v as "LLM" | "STT")
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {KIND_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel>واحد محاسبه تعرفه</FieldLabel>
                      <Select
                        value={mPricingUnit}
                        items={PRICING_UNIT_OPTIONS}
                        onValueChange={(v) =>
                          v &&
                          setMPricingUnit(v as "PER_1M_TOKENS" | "PER_MINUTE")
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRICING_UNIT_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>

                  {mPricingUnit === "PER_MINUTE" ? (
                    <Field>
                      <FieldLabel>قیمت هر دقیقه صدا (دلار)</FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        inputMode="decimal"
                        className="font-mono"
                        value={mInputUsd}
                        onChange={(e) => setMInputUsd(e.target.value)}
                        placeholder="0.006"
                      />
                    </Field>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Field>
                        <FieldLabel>توکن ورودی ($/1M)</FieldLabel>
                        <Input
                          dir="ltr"
                          type="text"
                          inputMode="decimal"
                          className="font-mono"
                          value={mInputUsd}
                          onChange={(e) => setMInputUsd(e.target.value)}
                          placeholder="0.15"
                        />
                      </Field>
                      <Field>
                        <FieldLabel>توکن کش ($/1M)</FieldLabel>
                        <Input
                          dir="ltr"
                          type="text"
                          inputMode="decimal"
                          className="font-mono"
                          value={mCachedUsd}
                          onChange={(e) => setMCachedUsd(e.target.value)}
                          placeholder="0.075"
                        />
                      </Field>
                      <Field>
                        <FieldLabel>توکن خروجی ($/1M)</FieldLabel>
                        <Input
                          dir="ltr"
                          type="text"
                          inputMode="decimal"
                          className="font-mono"
                          value={mOutputUsd}
                          onChange={(e) => setMOutputUsd(e.target.value)}
                          placeholder="0.60"
                        />
                      </Field>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field>
                      <FieldLabel>کمیسیون اختصاصی (٪)</FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        inputMode="decimal"
                        className="font-mono"
                        value={mCommOverride}
                        onChange={(e) => setMCommOverride(e.target.value)}
                        placeholder={`پیش‌فرض: ${selectedModalProvider?.commissionPercent ?? 0}`}
                      />
                      <FieldDescription className="text-[10px]">
                        خالی = ارث‌بری از پروایدر
                      </FieldDescription>
                    </Field>
                    <Field>
                      <FieldLabel>حاشیه سود شما (٪)</FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        inputMode="decimal"
                        className="font-mono"
                        value={mMarkup}
                        onChange={(e) => setMMarkup(e.target.value)}
                        placeholder="35"
                      />
                    </Field>
                    <Field>
                      <FieldLabel>ترتیب نمایش</FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        inputMode="numeric"
                        className="font-mono"
                        value={mSortOrder}
                        onChange={(e) => setMSortOrder(e.target.value)}
                      />
                    </Field>
                  </div>

                  {/* پیش‌نمایش زنده فرمول هزینه */}
                  <div className="space-y-1.5 rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs">
                    <div className="font-semibold text-primary">
                      پیش‌نمایش زنده محاسبه (
                      {mPricingUnit === "PER_MINUTE"
                        ? "بابت ۱ دقیقه صدا"
                        : "بابت ۱۰هزار ورودی + ۵هزار کش + ۱هزار خروجی"}
                      ):
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <span className="text-muted-foreground">هزینه خام مدل:</span>
                      <span className="text-left font-mono" dir="ltr">
                        {formatUsd(modalPreview.baseUsd)}
                      </span>
                      <span className="text-muted-foreground">کمیسیون پروایدر:</span>
                      <span className="text-left font-mono" dir="ltr">
                        +{formatUsd(modalPreview.commUsd)}
                      </span>
                      <span className="text-muted-foreground">
                        هزینه کل پرداختی به پروایدر:
                      </span>
                      <span className="text-left font-semibold tabular-nums">
                        {modalPreview.providerTotalToman.toLocaleString("fa-IR")} تومان (
                        <span dir="ltr" className="font-mono">
                          {formatUsd(modalPreview.providerTotalUsd)}
                        </span>
                        )
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        مبلغ کسرشده از کیف پول کلینیک:
                      </span>
                      <span className="text-left font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {modalPreview.clinicToman.toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  </div>

                  <Field>
                    <FieldLabel>توضیحات (نمایشی برای انتخابگر کلینیک)</FieldLabel>
                    <Textarea
                      rows={2}
                      value={mDescription}
                      onChange={(e) => setMDescription(e.target.value)}
                      placeholder="مثلاً: سریع و اقتصادی برای کارهای روزمره پذیرش..."
                    />
                  </Field>

                  <div className="flex flex-wrap items-center gap-6 pb-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={mIsActive}
                        onCheckedChange={(v) => setMIsActive(Boolean(v))}
                      />
                      مدل فعال باشد
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={mIsDefault}
                        onCheckedChange={(v) => setMIsDefault(Boolean(v))}
                      />
                      مدل پیش‌فرض در نوع خودش باشد
                    </label>
                  </div>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingModel}
                  onClick={() => setModelDialogOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button type="submit" disabled={isSavingModel} className="gap-1.5">
                {isSavingModel && <Loader2 className="size-4 animate-spin" />}
                {editingModel ? "ذخیره تغییرات مدل" : "ثبت مدل"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* مودال افزودن / ویرایش پروایدر */}
      <ResponsiveDialog
        open={providerDialogOpen}
        onOpenChange={(next) =>
          !isSavingProvider && setProviderDialogOpen(next)
        }
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-xl" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editingProvider ? "ویرایش پروایدر API" : "افزودن پروایدر جدید"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              هر سرویس OpenAI-Compatible (لیارا، OpenAI مستقیم، OpenRouter، AvalAI، Gemini یا سرور محلی) را اینجا تعریف کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSaveProvider} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-5">
                <FieldGroup>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>نام نمایشی *</FieldLabel>
                      <Input
                        required
                        value={pTitle}
                        onChange={(e) => setPTitle(e.target.value)}
                        placeholder="مثلاً: لیارا (Liara AI)"
                      />
                    </Field>
                    <Field>
                      <FieldLabel>کلید یکتا (انگلیسی) *</FieldLabel>
                      <Input
                        required
                        dir="ltr"
                        disabled={Boolean(editingProvider)}
                        className="font-mono uppercase"
                        value={pKey}
                        onChange={(e) =>
                          setPKey(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9_]/g, "_")
                          )
                        }
                        placeholder="OPENAI"
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel>نوع آداپتور</FieldLabel>
                    <Select
                      value={pAdapter}
                      items={ADAPTER_OPTIONS}
                      onValueChange={(v) =>
                        v &&
                        setPAdapter(
                          v as
                            | "OPENAI_COMPATIBLE"
                            | "ANTHROPIC"
                            | "GEMINI_NATIVE"
                        )
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ADAPTER_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>آدرس پایه (Base URL)</FieldLabel>
                      <Input
                        dir="ltr"
                        className="font-mono text-xs"
                        value={pBaseUrl}
                        onChange={(e) => setPBaseUrl(e.target.value)}
                        placeholder="https://api.openai.com/v1"
                      />
                    </Field>
                    <Field>
                      <FieldLabel>نام متغیر محیطی کلید API در .env</FieldLabel>
                      <Input
                        dir="ltr"
                        className="font-mono text-xs uppercase"
                        value={pApiKeyEnv}
                        onChange={(e) =>
                          setPApiKeyEnv(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9_]/g, "_")
                          )
                        }
                        placeholder="OPENAI_API_KEY"
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>کمیسیون پروایدر (٪)</FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        inputMode="decimal"
                        className="font-mono"
                        value={pCommission}
                        onChange={(e) => setPCommission(e.target.value)}
                        placeholder="25 برای لیارا، 0 برای OpenAI"
                      />
                    </Field>
                    <Field>
                      <FieldLabel>ترتیب نمایش</FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        inputMode="numeric"
                        className="font-mono"
                        value={pSortOrder}
                        onChange={(e) => setPSortOrder(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel>هدرهای سفارشی (JSON اختیاری)</FieldLabel>
                    <Textarea
                      dir="ltr"
                      rows={2}
                      className="font-mono text-xs"
                      value={pHeadersJson}
                      onChange={(e) => setPHeadersJson(e.target.value)}
                      placeholder='{"HTTP-Referer": "https://your-site.ir"}'
                    />
                  </Field>

                  <Field>
                    <FieldLabel>یادداشت</FieldLabel>
                    <Input
                      value={pNotes}
                      onChange={(e) => setPNotes(e.target.value)}
                      placeholder="توضیح اختیاری درباره این پروایدر..."
                    />
                  </Field>

                  <div className="flex flex-wrap items-center gap-6 pb-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={pIsActive}
                        onCheckedChange={(v) => setPIsActive(Boolean(v))}
                      />
                      پروایدر فعال باشد
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={pIsDefault}
                        onCheckedChange={(v) => setPIsDefault(Boolean(v))}
                      />
                      پروایدر پیش‌فرض سیستم باشد
                    </label>
                  </div>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingProvider}
                  onClick={() => setProviderDialogOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button
                type="submit"
                disabled={isSavingProvider}
                className="gap-1.5"
              >
                {isSavingProvider && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {editingProvider ? "ذخیره تغییرات پروایدر" : "ثبت پروایدر"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* تایید حذف */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !isDeleting && setDeleteTarget(null)}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              حذف {deleteTarget?.kind === "model" ? "مدل" : "پروایدر"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              آیا از حذف <strong>«{deleteTarget?.label}»</strong> مطمئن هستید؟
              سوابق مصرف قبلی در دیتابیس حفظ می‌شوند.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "در حال حذف..." : "تایید و حذف"}
            </AlertDialogAction>
            <AlertDialogCancel disabled={isDeleting}>انصراف</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
