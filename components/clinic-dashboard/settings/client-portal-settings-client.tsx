"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  BellRing,
  CalendarClock,
  Check,
  FileImage,
  Gift,
  Headphones,
  Loader2,
  RotateCcw,
  Save,
  Smartphone,
  Tag,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toastManager } from "@/components/ui/toast";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { cn } from "@/lib/core/utils";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  ALL_PROFILE_FIELDS,
  DEFAULT_PROFILE_FIELDS,
  type ProfileFieldKey,
} from "@/lib/domain/client-portal/profile-completeness";
import {
  REMINDER_HOURS_OPTIONS,
  WEB_PUSH_EVENT_OPTIONS,
  type AppointmentReminderSettings,
  type WebPushEventKey,
  type WebPushSettings,
} from "@/lib/domain/client-portal/web-push-config";
import {
  saveClientPortalConfigAction,
  type ClientPortalConfigInput,
} from "@/app/clinic-dashboard/(dashboard)/settings/client-portal/actions";

interface ClientPortalSettingsClientProps {
  clinicName: string;
  initialConfig: ClientPortalConfigInput;
}

export function ClientPortalSettingsClient({
  clinicName,
  initialConfig,
}: ClientPortalSettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [allowAttachmentsView, setAllowAttachmentsView] = React.useState(
    initialConfig.allowAttachmentsView
  );
  const [callCenterEnabled, setCallCenterEnabled] = React.useState(
    initialConfig.callCenterEnabled
  );
  const [allowRescheduleRequest, setAllowRescheduleRequest] = React.useState(
    initialConfig.allowRescheduleRequest
  );
  const [showOffersAndDiscounts, setShowOffersAndDiscounts] = React.useState(
    initialConfig.showOffersAndDiscounts
  );
  const [profileRewardEnabled, setProfileRewardEnabled] = React.useState(
    initialConfig.profileRewardEnabled
  );
  const [profileRewardAmount, setProfileRewardAmount] = React.useState(
    initialConfig.profileRewardAmount > 0
      ? String(initialConfig.profileRewardAmount)
      : ""
  );
  const [requiredFields, setRequiredFields] = React.useState<ProfileFieldKey[]>(
    initialConfig.profileRewardRequiredFields.length > 0
      ? initialConfig.profileRewardRequiredFields
      : DEFAULT_PROFILE_FIELDS
  );
  const [webPushSettings, setWebPushSettings] = React.useState<WebPushSettings>(
    initialConfig.webPushSettings
  );
  const [reminderSettings, setReminderSettings] =
    React.useState<AppointmentReminderSettings>(initialConfig.reminderSettings);

  const parsedRewardAmount = React.useMemo(() => {
    const num = Number(
      normalizePersianDigits(profileRewardAmount).replace(/[^\d]/g, "")
    );
    return Number.isFinite(num) ? Math.max(0, Math.floor(num)) : 0;
  }, [profileRewardAmount]);

  function toggleField(key: ProfileFieldKey) {
    setRequiredFields((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function toggleWebPushEvent(key: WebPushEventKey, checked: boolean) {
    setWebPushSettings((prev) => ({
      ...prev,
      [key]: checked,
    }));
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();

    if (profileRewardEnabled && parsedRewardAmount <= 0) {
      toastManager.add({
        type: "error",
        title: "مبلغ پاداش نامعتبر است",
        description: "لطفاً مبلغ پاداش تکمیل پروفایل را به تومان وارد کنید.",
      });
      return;
    }

    if (profileRewardEnabled && requiredFields.length === 0) {
      toastManager.add({
        type: "error",
        title: "فیلدی انتخاب نشده است",
        description: "حداقل یک فیلد الزامی برای دریافت پاداش انتخاب کنید.",
      });
      return;
    }

    startTransition(async () => {
      const res = await saveClientPortalConfigAction({
        allowAttachmentsView,
        callCenterEnabled,
        allowRescheduleRequest,
        showOffersAndDiscounts,
        profileRewardEnabled,
        profileRewardAmount: parsedRewardAmount,
        profileRewardRequiredFields: requiredFields,
        webPushSettings,
        reminderSettings,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره‌سازی",
          description: res.error || "ذخیره تنظیمات پرتال مراجعین ناموفق بود.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تنظیمات ذخیره شد",
        description:
          "تغییرات پرتال مراجعین، یادآور نوبت و تنظیمات وب پوش اعمال شد.",
      });
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 pb-16 md:p-0" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          تنظیمات پرتال مراجعین
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          مدیریت امکانات قابل‌مشاهده، یادآور قبل از نوبت و اعلان‌های وب پوش برای مراجعین «{clinicName}»
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* کارت ۱: دسترسی‌ها و بخش‌های پرتال */}
        <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
          <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Smartphone className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                امکانات و دسترسی‌های مراجعین
              </h2>
              <p className="text-xs text-muted-foreground">
                تعیین کنید مراجعین در صفحه کلینیک شما به چه بخش‌هایی دسترسی داشته باشند
              </p>
            </div>
          </div>

          <FieldGroup className="space-y-3">
            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/70 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel
                  htmlFor="portal-offers"
                  className="flex cursor-pointer items-center gap-2 text-xs font-bold sm:text-sm"
                >
                  <Tag className="size-4 text-primary" />
                  نمایش آفرها، کش‌بک‌ها و کدهای تخفیف
                </FieldLabel>
                <FieldDescription className="text-[11px] leading-relaxed">
                  تب «تخفیف‌ها و آفرها» در پرتال فعال می‌شود تا مراجع کدهای تخفیف اختصاصی خودش، آفرهای عمومی و قوانین کش‌بک فعال کلینیک را ببیند.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="portal-offers"
                checked={showOffersAndDiscounts}
                onCheckedChange={(v) => setShowOffersAndDiscounts(Boolean(v))}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/70 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel
                  htmlFor="portal-attachments"
                  className="flex cursor-pointer items-center gap-2 text-xs font-bold sm:text-sm"
                >
                  <FileImage className="size-4 text-primary" />
                  مشاهده فایل‌ها و پیوست‌های پرونده
                </FieldLabel>
                <FieldDescription className="text-[11px] leading-relaxed">
                  در صورت فعال بودن، تب «فایل‌ها و پیوست‌ها» در پرتال نمایش داده می‌شود (فقط فایل‌هایی که تیک نمایش به مراجع دارند).
                </FieldDescription>
              </FieldContent>
              <Switch
                id="portal-attachments"
                checked={allowAttachmentsView}
                onCheckedChange={(v) => setAllowAttachmentsView(Boolean(v))}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/70 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel
                  htmlFor="portal-reschedule"
                  className="flex cursor-pointer items-center gap-2 text-xs font-bold sm:text-sm"
                >
                  <CalendarClock className="size-4 text-primary" />
                  اجازه ثبت درخواست جابه‌جایی نوبت
                </FieldLabel>
                <FieldDescription className="text-[11px] leading-relaxed">
                  مراجع می‌تواند برای نوبت‌های آینده خود درخواست تغییر تاریخ یا ساعت ارسال کند تا پس از تایید پذیرش اعمال شود.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="portal-reschedule"
                checked={allowRescheduleRequest}
                onCheckedChange={(v) => setAllowRescheduleRequest(Boolean(v))}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="justify-between rounded-xl border border-border/70 bg-muted/20 p-4"
            >
              <FieldContent>
                <FieldLabel
                  htmlFor="portal-callcenter"
                  className="flex cursor-pointer items-center gap-2 text-xs font-bold sm:text-sm"
                >
                  <Headphones className="size-4 text-primary" />
                  نمایش تاریخچه مرکز تماس (کال‌سنتر)
                </FieldLabel>
                <FieldDescription className="text-[11px] leading-relaxed">
                  در صورت اتصال مرکز تماس، تب گزارش مکالمات و تماس‌های ثبت‌شده برای مراجع فعال می‌شود.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="portal-callcenter"
                checked={callCenterEnabled}
                onCheckedChange={(v) => setCallCenterEnabled(Boolean(v))}
              />
            </Field>
          </FieldGroup>
        </div>

        {/* کارت ۲: یادآور قبل از نوبت و تایید/لغو حضور */}
        <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <AlarmClock className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  یادآور نوبت و تایید/لغو حضور مراجع
                </h2>
                <p className="text-xs text-muted-foreground">
                  زمان ارسال یادآور خودکار پیش از نوبت و امکان تایید حضور یا درخواست لغو توسط مراجع در پرتال
                </p>
              </div>
            </div>

            <Switch
              id="reminder-master"
              checked={reminderSettings.enabled}
              onCheckedChange={(v) =>
                setReminderSettings((prev) => ({
                  ...prev,
                  enabled: Boolean(v),
                }))
              }
            />
          </div>

          <div
            className={cn(
              "space-y-4 transition-opacity",
              !reminderSettings.enabled && "pointer-events-none opacity-55"
            )}
          >
            <FieldGroup className="space-y-3">
              <Field>
                <FieldLabel htmlFor="reminder-hours">
                  زمان ارسال یادآور قبل از نوبت
                </FieldLabel>
                <Select
                  value={String(reminderSettings.hoursBefore)}
                  items={REMINDER_HOURS_OPTIONS}
                  onValueChange={(v) =>
                    setReminderSettings((prev) => ({
                      ...prev,
                      hoursBefore: Number(v || 24),
                    }))
                  }
                  disabled={!reminderSettings.enabled}
                >
                  <SelectTrigger id="reminder-hours" className="max-w-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REMINDER_HOURS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-start justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="rm-confirm"
                      className="cursor-pointer text-xs font-bold text-foreground"
                    >
                      دکمه «تایید حضور» در پرتال
                    </label>
                    <p className="text-[11px] text-muted-foreground">
                      مراجع می‌تواند حضور قطعی خود در نوبت آینده را ثبت کند
                    </p>
                  </div>
                  <Switch
                    id="rm-confirm"
                    disabled={!reminderSettings.enabled}
                    checked={reminderSettings.allowClientConfirm}
                    onCheckedChange={(v) =>
                      setReminderSettings((prev) => ({
                        ...prev,
                        allowClientConfirm: Boolean(v),
                      }))
                    }
                  />
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="rm-cancel"
                      className="cursor-pointer text-xs font-bold text-foreground"
                    >
                      دکمه «درخواست لغو نوبت» در پرتال
                    </label>
                    <p className="text-[11px] text-muted-foreground">
                      مراجع می‌تواند درخواست لغو نوبت خود را برای پذیرش ارسال کند
                    </p>
                  </div>
                  <Switch
                    id="rm-cancel"
                    disabled={!reminderSettings.enabled}
                    checked={reminderSettings.allowClientCancelRequest}
                    onCheckedChange={(v) =>
                      setReminderSettings((prev) => ({
                        ...prev,
                        allowClientCancelRequest: Boolean(v),
                      }))
                    }
                  />
                </div>
              </div>
            </FieldGroup>
          </div>
        </div>

        {/* کارت ۳: تنظیمات وب پوش (Web Push) */}
        <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <BellRing className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  تنظیمات وب پوش (Web Push)
                </h2>
                <p className="text-xs text-muted-foreground">
                  مشخص کنید برای کدام رویدادها اعلان پوش نوتیفیکیشن با نام کلینیک شما ارسال شود
                </p>
              </div>
            </div>

            <Switch
              id="web-push-master"
              checked={webPushSettings.enabled}
              onCheckedChange={(v) =>
                setWebPushSettings((prev) => ({
                  ...prev,
                  enabled: Boolean(v),
                }))
              }
            />
          </div>

          <div
            className={cn(
              "grid grid-cols-1 gap-3 sm:grid-cols-2 transition-opacity",
              !webPushSettings.enabled && "pointer-events-none opacity-55"
            )}
          >
            {WEB_PUSH_EVENT_OPTIONS.map((ev) => (
              <div
                key={ev.key}
                className="flex items-start justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5"
              >
                <div className="space-y-1">
                  <label
                    htmlFor={`wp-${ev.key}`}
                    className="cursor-pointer text-xs font-bold text-foreground"
                  >
                    {ev.label}
                  </label>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {ev.description}
                  </p>
                </div>
                <Switch
                  id={`wp-${ev.key}`}
                  disabled={!webPushSettings.enabled}
                  checked={Boolean(webPushSettings[ev.key])}
                  onCheckedChange={(v) => toggleWebPushEvent(ev.key, Boolean(v))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* کارت ۴: پاداش تکمیل پروفایل */}
        <div className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <Gift className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  پاداش تکمیل پروفایل مراجعین
                </h2>
                <p className="text-xs text-muted-foreground">
                  پس از تکمیل ۱۰۰٪ فیلدهای انتخاب‌شده، کیف پول مراجع در کلینیک شما به‌صورت خودکار یک‌بار شارژ می‌شود
                </p>
              </div>
            </div>

            <Switch
              id="portal-reward-enabled"
              checked={profileRewardEnabled}
              onCheckedChange={(v) => setProfileRewardEnabled(Boolean(v))}
            />
          </div>

          <div
            className={cn(
              "space-y-5 transition-opacity",
              !profileRewardEnabled && "pointer-events-none opacity-55"
            )}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="portal-reward-amount">
                  مبلغ پاداش کیف پول (تومان)
                </FieldLabel>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    id="portal-reward-amount"
                    dir="ltr"
                    inputMode="numeric"
                    placeholder="مثلاً: 100000"
                    className="max-w-xs font-mono tabular-nums"
                    disabled={!profileRewardEnabled}
                    value={profileRewardAmount}
                    onChange={(e) =>
                      setProfileRewardAmount(
                        normalizePersianDigits(e.target.value).replace(
                          /[^\d]/g,
                          ""
                        )
                      )
                    }
                  />
                  {parsedRewardAmount > 0 && (
                    <Badge variant="secondary" className="w-fit font-medium">
                      {parsedRewardAmount.toLocaleString("fa-IR")} تومان
                    </Badge>
                  )}
                </div>
                <FieldDescription className="text-[11px]">
                  این مبلغ تنها یک‌بار به ازای هر مراجع و به کیف پول اختصاصی کلینیک شما اضافه می‌شود.
                </FieldDescription>
              </Field>
            </FieldGroup>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-foreground">
                    فیلدهای الزامی برای دریافت پاداش ({requiredFields.length.toLocaleString("fa-IR")} مورد)
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    مراجع باید تمام موارد انتخاب‌شده زیر را در پروفایل خود تکمیل کند
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    disabled={!profileRewardEnabled}
                    onClick={() =>
                      setRequiredFields(ALL_PROFILE_FIELDS.map((f) => f.key))
                    }
                  >
                    انتخاب همه
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 text-xs"
                    disabled={!profileRewardEnabled}
                    onClick={() => setRequiredFields(DEFAULT_PROFILE_FIELDS)}
                  >
                    <RotateCcw className="size-3.5" />
                    پیش‌فرض
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ALL_PROFILE_FIELDS.map((field) => {
                  const selected = requiredFields.includes(field.key);
                  return (
                    <button
                      key={field.key}
                      type="button"
                      disabled={!profileRewardEnabled}
                      onClick={() => toggleField(field.key)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-start text-xs transition-all",
                        selected
                          ? "border-primary bg-primary/8 font-semibold text-foreground ring-1 ring-primary/20"
                          : "border-border/80 bg-muted/20 text-muted-foreground hover:bg-muted/40"
                      )}
                    >
                      <span>{field.label}</span>
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background"
                        )}
                      >
                        {selected && <Check className="size-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* دکمه ذخیره */}
        <div className="flex justify-end">
          <Button type="submit" disabled={isPending} className="gap-2 px-6">
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {isPending ? "در حال ذخیره..." : "ذخیره تنظیمات پرتال مراجعین"}
          </Button>
        </div>
      </form>
    </div>
  );
}
