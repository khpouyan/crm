"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Field,
  FieldContent,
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
import { PriceInput } from "@/components/ui/price-input";
import { toastManager } from "@/components/ui/toast";
import {
  saveOnlineBookingSettingAction,
  type StaffDepositRuleItem,
} from "@/app/clinic-dashboard/(dashboard)/settings/appointments/online-booking/actions";

interface OnlineBookingSettingsClientProps {
  clinicName: string;
  hasSmartMultiBookingModule: boolean;
  staffList: Array<{
    id: string;
    fullName: string;
    jobTitle: string;
  }>;
  initialSetting: {
    isEnabled: boolean;
    slug: string;
    requireOtp: boolean;
    allowMultiSubService: boolean;
    allowMultiService: boolean;
    skipSingleStaffStep: boolean;
    maxSecretaryRequestDates: number;
    is24Hours: boolean;
    genderFieldMode: string;
    birthDateFieldMode: string;
    nationalIdFieldMode: string;
    paymentMode: string;
    depositAmount: number;
    noShowPolicy: string;
    staffDepositRules: StaffDepositRuleItem[];
    maxPendingPerClient: number;
    welcomeMessage: string;
  };
}

const FIELD_MODE_OPTIONS = [
  { value: "OPTIONAL", label: "اختیاری" },
  { value: "REQUIRED", label: "اجباری" },
  { value: "HIDDEN", label: "مخفی (عدم نمایش)" },
];

const PAYMENT_MODE_OPTIONS = [
  { value: "NONE", label: "رایگان (بدون بیعانه / پرداخت)" },
  { value: "DEPOSIT_FIXED", label: "بیعانه با مبلغ ثابت (تومان)" },
  { value: "DEPOSIT_PERCENT", label: "بیعانه درصدی از قیمت خدمت (%)" },
  { value: "FULL", label: "پرداخت کامل هزینه خدمت" },
];

const NOSHOW_POLICY_OPTIONS = [
  { value: "FORFEIT", label: "سوخت شدن بیعانه در صورت عدم مراجعه" },
  { value: "WALLET_CREDIT", label: "انتقال خودکار بیعانه به کیف پول مراجع" },
  { value: "REFUND", label: "برگشت وجه بیعانه به حساب مراجع" },
];

const STAFF_NOSHOW_POLICY_OPTIONS = [
  { value: "INHERIT", label: "مطابق قانون پیش‌فرض کلینیک" },
  ...NOSHOW_POLICY_OPTIONS,
];

export function OnlineBookingSettingsClient({
  clinicName,
  hasSmartMultiBookingModule,
  staffList,
  initialSetting,
}: OnlineBookingSettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [copied, setCopied] = React.useState(false);

  const [isEnabled, setIsEnabled] = React.useState(initialSetting.isEnabled);
  const [slug, setSlug] = React.useState(initialSetting.slug);
  const [requireOtp, setRequireOtp] = React.useState(initialSetting.requireOtp);
  const [allowMultiSubService, setAllowMultiSubService] = React.useState(
    initialSetting.allowMultiSubService
  );
  const [allowMultiService, setAllowMultiService] = React.useState(
    hasSmartMultiBookingModule ? initialSetting.allowMultiService : false
  );
  const [skipSingleStaffStep, setSkipSingleStaffStep] = React.useState(
    initialSetting.skipSingleStaffStep
  );
  const [maxSecretaryRequestDates, setMaxSecretaryRequestDates] =
    React.useState(String(initialSetting.maxSecretaryRequestDates || 5));
  const [is24Hours, setIs24Hours] = React.useState(initialSetting.is24Hours);
  const [genderFieldMode, setGenderFieldMode] = React.useState(
    initialSetting.genderFieldMode
  );
  const [birthDateFieldMode, setBirthDateFieldMode] = React.useState(
    initialSetting.birthDateFieldMode
  );
  const [nationalIdFieldMode, setNationalIdFieldMode] = React.useState(
    initialSetting.nationalIdFieldMode
  );
  const [paymentMode, setPaymentMode] = React.useState(
    initialSetting.paymentMode
  );
  const [depositAmount, setDepositAmount] = React.useState(
    String(initialSetting.depositAmount || 0)
  );
  const [noShowPolicy, setNoShowPolicy] = React.useState(
    initialSetting.noShowPolicy || "FORFEIT"
  );
  const [staffDepositRules, setStaffDepositRules] = React.useState<
    StaffDepositRuleItem[]
  >(initialSetting.staffDepositRules || []);
  const [maxPendingPerClient, setMaxPendingPerClient] = React.useState(
    String(initialSetting.maxPendingPerClient || 2)
  );
  const [welcomeMessage, setWelcomeMessage] = React.useState(
    initialSetting.welcomeMessage
  );

  const [prereqModalTarget, setPrereqModalTarget] = React.useState<
    "ENABLE_BOOKING" | "ENABLE_MULTI_SERVICE" | null
  >(null);

  const bookingPath = `/book/${slug || "clinic"}`;

  const availableStaffToAdd = React.useMemo(() => {
    const usedIds = new Set(staffDepositRules.map((r) => r.clinicUserId));
    return staffList.filter((s) => !usedIds.has(s.id));
  }, [staffList, staffDepositRules]);

  function handleToggleMainEnabled(nextVal: boolean) {
    if (nextVal) {
      setPrereqModalTarget("ENABLE_BOOKING");
    } else {
      setIsEnabled(false);
    }
  }

  function handleToggleMultiService(nextVal: boolean) {
    if (!hasSmartMultiBookingModule) {
      toastManager.add({
        type: "error",
        title: "ماژول غیرفعال است",
        description:
          "قابلیت انتخاب هم‌زمان چند خدمت مختلف (موتور زنجیره‌ای) نیازمند فعال‌سازی ماژول «رزرو چندخدمتی هوشمند» از پشتیبانی است.",
      });
      return;
    }
    if (nextVal) {
      setPrereqModalTarget("ENABLE_MULTI_SERVICE");
    } else {
      setAllowMultiService(false);
    }
  }

  function handleConfirmPrereq() {
    if (prereqModalTarget === "ENABLE_BOOKING") {
      setIsEnabled(true);
    } else if (prereqModalTarget === "ENABLE_MULTI_SERVICE") {
      setAllowMultiService(true);
    }
    setPrereqModalTarget(null);
  }

  function handleAddStaffRule() {
    const first = availableStaffToAdd[0];
    if (!first) return;
    setStaffDepositRules((prev) => [
      ...prev,
      {
        clinicUserId: first.id,
        paymentMode: "DEPOSIT_FIXED",
        depositAmount: 200000,
        noShowPolicy: "INHERIT",
      },
    ]);
  }

  function handleUpdateStaffRule(
    index: number,
    patch: Partial<StaffDepositRuleItem>
  ) {
    setStaffDepositRules((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  }

  function handleRemoveStaffRule(index: number) {
    setStaffDepositRules((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleCopyLink() {
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(`${origin}${bookingPath}`);
      setCopied(true);
      toastManager.add({
        type: "success",
        title: "لینک کپی شد",
        description: "لینک اختصاصی نوبت‌دهی آنلاین در کلیپ‌بورد کپی شد.",
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toastManager.add({
        type: "error",
        title: "خطا",
        description: "امکان کپی کردن لینک وجود ندارد.",
      });
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveOnlineBookingSettingAction({
        isEnabled,
        slug,
        requireOtp,
        allowMultiSubService,
        allowMultiService,
        skipSingleStaffStep,
        maxSecretaryRequestDates: Number(maxSecretaryRequestDates) || 5,
        is24Hours,
        genderFieldMode,
        birthDateFieldMode,
        nationalIdFieldMode,
        paymentMode,
        depositAmount: Number(depositAmount) || 0,
        noShowPolicy,
        staffDepositRules,
        maxPendingPerClient: Number(maxPendingPerClient) || 2,
        welcomeMessage,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره‌سازی",
          description: res.error || "ذخیره تنظیمات نوبت‌دهی آنلاین ناموفق بود.",
        });
        return;
      }

      if (res.slug) setSlug(res.slug);

      toastManager.add({
        type: "success",
        title: "تنظیمات ذخیره شد",
        description: "تنظیمات نوبت‌دهی آنلاین کلینیک با موفقیت به‌روزرسانی شد.",
      });
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 pb-16 md:p-0" dir="rtl">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            تنظیمات نوبت‌دهی آنلاین
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            پیکربندی لینک اختصاصی، درخواست نوبت منشی، رزرو چندخدمتی، احراز هویت پیامکی و بیعانه آنلاین برای {clinicName}
          </p>
        </div>

        <Badge variant={isEnabled ? "default" : "secondary"} className="w-fit">
          {isEnabled ? "نوبت‌دهی آنلاین فعال است" : "غیرفعال"}
        </Badge>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* کارت ۱: وضعیت و اسلاگ اختصاصی */}
        <div className="space-y-5 rounded-2xl border bg-card p-5 shadow-2xs">
          <div className="flex items-center gap-2 border-b pb-3">
            <Globe className="size-5 text-primary" />
            <h2 className="text-sm font-bold">آدرس اختصاصی و فعال‌سازی</h2>
          </div>

          <FieldGroup>
            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/80 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel htmlFor="ob-enabled" className="cursor-pointer font-bold">
                  فعال‌سازی صفحه نوبت‌دهی آنلاین
                </FieldLabel>
                <FieldDescription className="text-xs">
                  اسلات‌های آزاد به‌صورت خودکار بر اساس زمان‌بندی اختصاصی هر سرویس و هر پرسنل ساخته می‌شوند و نوبت‌ها با وضعیت «در انتظار تایید» ثبت می‌گردند.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="ob-enabled"
                checked={isEnabled}
                onCheckedChange={(v) => handleToggleMainEnabled(Boolean(v))}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="ob-slug">اسلاگ اختصاصی کلینیک *</FieldLabel>
                <Input
                  id="ob-slug"
                  dir="ltr"
                  placeholder="مثلاً: arama-clinic"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                />
                <FieldDescription className="text-[11px]">
                  آدرس:{" "}
                  <span dir="ltr" className="font-mono text-foreground">
                    {bookingPath}
                  </span>
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="ob-max-pending">
                  سقف نوبت در انتظار تایید
                </FieldLabel>
                <Input
                  id="ob-max-pending"
                  type="number"
                  min={1}
                  max={10}
                  dir="ltr"
                  value={maxPendingPerClient}
                  onChange={(e) => setMaxPendingPerClient(e.target.value)}
                />
                <FieldDescription className="text-[11px]">
                  برای هر شماره موبایل
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="ob-max-sec-dates">
                  سقف تاریخ در درخواست منشی
                </FieldLabel>
                <Input
                  id="ob-max-sec-dates"
                  type="number"
                  min={1}
                  max={14}
                  dir="ltr"
                  value={maxSecretaryRequestDates}
                  onChange={(e) => setMaxSecretaryRequestDates(e.target.value)}
                />
                <FieldDescription className="text-[11px]">
                  تعداد تاریخ قابل انتخاب (مثلاً ۵ روز)
                </FieldDescription>
              </Field>
            </div>

            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/80 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel htmlFor="ob-skip-single-staff" className="cursor-pointer font-bold">
                  رد شدن خودکار از مرحله انتخاب پرسنل (در حالت تک‌پرسنل)
                </FieldLabel>
                <FieldDescription className="text-xs">
                  اگر برای خدمت انتخاب‌شده فقط یک پرسنل مجاز وجود داشته باشد، در صورت فعال بودن این گزینه مرحله انتخاب پرسنل نمایش داده نمی‌شود و مراجع مستقیم به انتخاب تاریخ می‌رود.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="ob-skip-single-staff"
                checked={skipSingleStaffStep}
                onCheckedChange={(v) => setSkipSingleStaffStep(Boolean(v))}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/80 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel htmlFor="ob-24h" className="cursor-pointer font-bold">
                  کلینیک ۲۴ ساعته است (نمایش شیفت شب)
                </FieldLabel>
                <FieldDescription className="text-xs">
                  در صورت فعال بودن، مراجع در حالت «منشی برایم نوبت رزرو کند» علاوه بر شیفت صبح و عصر، امکان انتخاب شیفت شب را هم خواهد داشت.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="ob-24h"
                checked={is24Hours}
                onCheckedChange={(v) => setIs24Hours(Boolean(v))}
              />
            </Field>

            {slug && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-muted/30 p-3.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    لینک مستقیم رزرو آنلاین کلینیک شما:
                  </div>
                  <div dir="ltr" className="truncate font-mono text-xs font-semibold text-primary">
                    {bookingPath}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={handleCopyLink}
                  >
                    {copied ? (
                      <Check className="size-3.5 text-primary" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    کپی لینک
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    nativeButton={false}
                    className="gap-1.5 text-xs"
                    render={<Link href={bookingPath} target="_blank" />}
                  >
                    <ExternalLink className="size-3.5" />
                    مشاهده صفحه
                  </Button>
                </div>
              </div>
            )}

            <Field>
              <FieldLabel htmlFor="ob-welcome">
                پیام خوش‌آمدگویی / توضیحات بالای صفحه (اختیاری)
              </FieldLabel>
              <Textarea
                id="ob-welcome"
                rows={2}
                placeholder="مثلاً: لطفاً ۱۵ دقیقه پیش از زمان نوبت در کلینیک حضور داشته باشید..."
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
              />
            </Field>
          </FieldGroup>
        </div>

        {/* کارت ۲: انتخاب هم‌زمان چند سرویس و زیرسرویس */}
        <div className="space-y-5 rounded-2xl border bg-card p-5 shadow-2xs">
          <div className="flex items-center gap-2 border-b pb-3">
            <Layers className="size-5 text-primary" />
            <h2 className="text-sm font-bold">تنظیمات انتخاب چند زیرسرویس و چند خدمت</h2>
          </div>

          <FieldGroup>
            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/80 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel htmlFor="ob-multi-sub" className="cursor-pointer font-bold">
                  امکان انتخاب چند زیرسرویس هم‌زمان
                </FieldLabel>
                <FieldDescription className="text-xs">
                  مثلاً در خدمت لیزر، مراجع بتواند هم‌زمان چند ناحیه (بیکینی + زیربغل + پا) را انتخاب کند و مجموع زمان آن‌ها به‌صورت خودکار محاسبه شود.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="ob-multi-sub"
                checked={allowMultiSubService}
                onCheckedChange={(v) => setAllowMultiSubService(Boolean(v))}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/80 bg-muted/20 p-4"
            >
              <FieldContent>
                <div className="flex flex-wrap items-center gap-2">
                  <FieldLabel htmlFor="ob-multi-srv" className="cursor-pointer font-bold">
                    امکان انتخاب چند خدمت مختلف در یک رزرو
                  </FieldLabel>
                  {!hasSmartMultiBookingModule && (
                    <Badge
                      variant="outline"
                      className="gap-1 border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300"
                    >
                      <Lock className="size-3" />
                      ماژول ویژه (نیازمند فعال‌سازی)
                    </Badge>
                  )}
                </div>
                <FieldDescription className="text-xs">
                  مثلاً مراجع بتواند هم‌زمان «ژل لب» و «لیزر» را انتخاب کند و سیستم زمان‌های خالی پیوسته و متناسب برای هر اتاق را به او پیشنهاد دهد.
                  {!hasSmartMultiBookingModule && (
                    <span className="mt-1 block font-medium text-amber-700 dark:text-amber-300">
                      برای فعال‌سازی این قابلیت، از بخش «پشتیبانی و تیکت» درخواست فعال‌سازی ماژول «رزرو چندخدمتی هوشمند» را ثبت کنید.
                    </span>
                  )}
                </FieldDescription>
              </FieldContent>
              <Switch
                id="ob-multi-srv"
                disabled={!hasSmartMultiBookingModule}
                checked={allowMultiService}
                onCheckedChange={(v) => handleToggleMultiService(Boolean(v))}
              />
            </Field>
          </FieldGroup>
        </div>

        {/* کارت ۳: احراز هویت OTP و فیلدهای فرم مراجع */}
        <div className="space-y-5 rounded-2xl border bg-card p-5 shadow-2xs">
          <div className="flex items-center gap-2 border-b pb-3">
            <UserCheck className="size-5 text-primary" />
            <h2 className="text-sm font-bold">احراز هویت (OTP) و فیلدهای فرم مراجع</h2>
          </div>

          <FieldGroup>
            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/80 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel
                  htmlFor="ob-otp"
                  className="flex cursor-pointer items-center gap-1.5 font-bold"
                >
                  <ShieldCheck className="size-4 text-primary" />
                  الزام تایید شماره موبایل با کد پیامکی (OTP)
                </FieldLabel>
                <FieldDescription className="text-xs">
                  در صورت غیرفعال بودن (حالت تست)، مراجع بدون دریافت پیامک OTP می‌تواند فرم را تکمیل و نوبت ثبت کند.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="ob-otp"
                checked={requireOtp}
                onCheckedChange={(v) => setRequireOtp(Boolean(v))}
              />
            </Field>

            <div className="rounded-xl border border-border/70 bg-muted/25 p-3.5 text-xs text-muted-foreground">
              فیلدهای <strong className="text-foreground">نام و نام خانوادگی</strong> و{" "}
              <strong className="text-foreground">شماره تماس</strong> همواره در مرحله پایانی اجباری هستند. وضعیت سایر فیلدها را مشخص کنید:
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="ob-gender">فیلد جنسیت</FieldLabel>
                <Select
                  value={genderFieldMode}
                  items={FIELD_MODE_OPTIONS}
                  onValueChange={(v) => setGenderFieldMode(v || "OPTIONAL")}
                >
                  <SelectTrigger id="ob-gender" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIELD_MODE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="ob-birth">فیلد تاریخ تولد</FieldLabel>
                <Select
                  value={birthDateFieldMode}
                  items={FIELD_MODE_OPTIONS}
                  onValueChange={(v) => setBirthDateFieldMode(v || "OPTIONAL")}
                >
                  <SelectTrigger id="ob-birth" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIELD_MODE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="ob-natid">فیلد کد ملی</FieldLabel>
                <Select
                  value={nationalIdFieldMode}
                  items={FIELD_MODE_OPTIONS}
                  onValueChange={(v) => setNationalIdFieldMode(v || "OPTIONAL")}
                >
                  <SelectTrigger id="ob-natid" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIELD_MODE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FieldGroup>
        </div>

        {/* کارت ۴: تنظیمات بیعانه، قانون عدم مراجعه و استثنای پرسنل */}
        <div className="space-y-5 rounded-2xl border bg-card p-5 shadow-2xs">
          <div className="flex items-center gap-2 border-b pb-3">
            <CreditCard className="size-5 text-primary" />
            <h2 className="text-sm font-bold">
              تنظیمات بیعانه، قانون عدم مراجعه و استثنای پرسنل
            </h2>
          </div>

          <FieldGroup>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ob-pay-mode">
                  قانون پیش‌فرض پرداخت کلینیک
                </FieldLabel>
                <Select
                  value={paymentMode}
                  items={PAYMENT_MODE_OPTIONS}
                  onValueChange={(v) => setPaymentMode(v || "NONE")}
                >
                  <SelectTrigger id="ob-pay-mode" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_MODE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              {paymentMode === "DEPOSIT_FIXED" && (
                <Field>
                  <FieldLabel htmlFor="ob-deposit-fixed">
                    مبلغ ثابت بیعانه (تومان)
                  </FieldLabel>
                  <PriceInput
                    id="ob-deposit-fixed"
                    value={Number(depositAmount) || 0}
                    onValueChange={(val) => setDepositAmount(String(val ?? 0))}
                  />
                </Field>
              )}

              {paymentMode === "DEPOSIT_PERCENT" && (
                <Field>
                  <FieldLabel htmlFor="ob-deposit-percent">
                    درصد بیعانه از مبلغ خدمت (%)
                  </FieldLabel>
                  <Input
                    id="ob-deposit-percent"
                    type="number"
                    min={1}
                    max={100}
                    dir="ltr"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                  />
                </Field>
              )}

              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="ob-noshow-policy">
                  تکلیف بیعانه در صورت لغو یا عدم مراجعه (پیش‌فرض کلینیک)
                </FieldLabel>
                <Select
                  value={noShowPolicy}
                  items={NOSHOW_POLICY_OPTIONS}
                  onValueChange={(v) => setNoShowPolicy(v || "FORFEIT")}
                >
                  <SelectTrigger id="ob-noshow-policy" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NOSHOW_POLICY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="size-4 text-primary" />
                  <div>
                    <div className="text-xs font-bold text-foreground">
                      قانون اختصاصی بیعانه به تفکیک پرسنل
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      می‌توانید برای پرسنل شلوغ بیعانه فعال کنید و برای سایرین رایگان بگذارید.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={availableStaffToAdd.length === 0}
                  onClick={handleAddStaffRule}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="size-3.5" />
                  افزودن قانون پرسنل
                </Button>
              </div>

              {staffDepositRules.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-background/60 py-5 text-center text-xs text-muted-foreground">
                  قانون اختصاصی برای هیچ پرسنلی ثبت نشده است؛ قانون پیش‌فرض کلینیک برای همه اعمال می‌شود.
                </div>
              ) : (
                <div className="space-y-3">
                  {staffDepositRules.map((rule, idx) => {
                    const usedByOthers = new Set(
                      staffDepositRules
                        .filter((_, i) => i !== idx)
                        .map((r) => r.clinicUserId)
                    );
                    const staffOptions = staffList
                      .filter((s) => !usedByOthers.has(s.id))
                      .map((s) => ({
                        value: s.id,
                        label: `${s.fullName} (${s.jobTitle})`,
                      }));

                    return (
                      <div
                        key={`${rule.clinicUserId}-${idx}`}
                        className="space-y-3 rounded-xl border bg-background p-3.5"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <Field>
                            <FieldLabel className="text-[11px]">پرسنل</FieldLabel>
                            <Select
                              value={rule.clinicUserId}
                              items={staffOptions}
                              onValueChange={(v) =>
                                handleUpdateStaffRule(idx, {
                                  clinicUserId: v || rule.clinicUserId,
                                })
                              }
                            >
                              <SelectTrigger className="w-full text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {staffOptions.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>

                          <Field>
                            <FieldLabel className="text-[11px]">
                              حالت پرداخت
                            </FieldLabel>
                            <Select
                              value={rule.paymentMode}
                              items={PAYMENT_MODE_OPTIONS}
                              onValueChange={(v) =>
                                handleUpdateStaffRule(idx, {
                                  paymentMode: (v ||
                                    "NONE") as StaffDepositRuleItem["paymentMode"],
                                })
                              }
                            >
                              <SelectTrigger className="w-full text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PAYMENT_MODE_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>

                          {rule.paymentMode === "DEPOSIT_FIXED" && (
                            <Field>
                              <FieldLabel className="text-[11px]">
                                مبلغ بیعانه (تومان)
                              </FieldLabel>
                              <PriceInput
                                value={rule.depositAmount || 0}
                                onValueChange={(val) =>
                                  handleUpdateStaffRule(idx, {
                                    depositAmount: val ?? 0,
                                  })
                                }
                              />
                            </Field>
                          )}

                          {rule.paymentMode === "DEPOSIT_PERCENT" && (
                            <Field>
                              <FieldLabel className="text-[11px]">
                                درصد بیعانه (%)
                              </FieldLabel>
                              <Input
                                type="number"
                                min={1}
                                max={100}
                                dir="ltr"
                                value={String(rule.depositAmount || 0)}
                                onChange={(e) =>
                                  handleUpdateStaffRule(idx, {
                                    depositAmount: Number(e.target.value) || 0,
                                  })
                                }
                              />
                            </Field>
                          )}

                          <Field>
                            <FieldLabel className="text-[11px]">
                              قانون عدم مراجعه
                            </FieldLabel>
                            <Select
                              value={rule.noShowPolicy || "INHERIT"}
                              items={STAFF_NOSHOW_POLICY_OPTIONS}
                              onValueChange={(v) =>
                                handleUpdateStaffRule(idx, {
                                  noShowPolicy: (v ||
                                    "INHERIT") as StaffDepositRuleItem["noShowPolicy"],
                                })
                              }
                            >
                              <SelectTrigger className="w-full text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STAFF_NOSHOW_POLICY_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>
                        </div>

                        <div className="flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1 text-xs text-destructive hover:text-destructive"
                            onClick={() => handleRemoveStaffRule(idx)}
                          >
                            <Trash2 className="size-3.5" />
                            حذف این استثنا
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </FieldGroup>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isPending} className="gap-2 px-6">
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {isPending ? "در حال ذخیره..." : "ذخیره تنظیمات نوبت‌دهی آنلاین"}
          </Button>
        </div>
      </form>

      {/* مودال یادآوری پیش‌نیازهای الزامی قبل از فعال‌سازی */}
      <ResponsiveDialog
        open={prereqModalTarget !== null}
        onOpenChange={(open) => !open && setPrereqModalTarget(null)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-lg" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-500" />
              پیش‌نیازهای فعال‌سازی نوبت‌دهی آنلاین
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              برای عملکرد دقیق سیستم و جلوگیری از جستجوی بی‌نتیجه، لطفاً مطمئن شوید موارد زیر را کامل تنظیم کرده‌اید:
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
            <div className="space-y-2.5 px-5 pb-2 text-xs leading-relaxed">
              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <strong className="text-foreground">ساعات کاری کلینیک:</strong>{" "}
                  شیفت‌های باز و روزهای تعطیل کلینیک در بخش «ساعات کاری کلینیک» ثبت شده باشد.
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <strong className="text-foreground">تایم حضور تمام پرسنل:</strong>{" "}
                  برنامه حضور تمام پرسنل ارائه‌دهنده خدمات در بخش «زمان‌بندی پرسنل» مشخص شده باشد.
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <strong className="text-foreground">زمان‌بندی سرویس‌ها و زیرسرویس‌ها:</strong>{" "}
                  مدت‌زمان انجام هر خدمت و زیرسرویس به‌دقت تعیین شده باشد.
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <strong className="text-foreground">اتاق‌ها و فضاهای کلینیک:</strong>{" "}
                  اتاق‌ها، ظرفیت، پرایوسی و سرویس‌های مجاز هر اتاق در «مدیریت فضاها» تعریف شده باشد.
                </div>
              </div>
            </div>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter className="gap-2">
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPrereqModalTarget(null)}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              className="w-full sm:w-auto"
              onClick={handleConfirmPrereq}
            >
              تایید می‌کنم و فعال شود
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
