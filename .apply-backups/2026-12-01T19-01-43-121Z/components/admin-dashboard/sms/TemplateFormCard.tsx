// components/admin-dashboard/sms/TemplateFormCard.tsx
"use client";

import * as React from "react";
import { Send, Save, RotateCcw, Hash, Sparkles } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DEFAULT_SMS_CATEGORIES,
  SITE_SMS_VARIABLES,
  calculatePersianSmsBreakdown,
  formatTokenPlaceholder,
  type AdminSmsTemplateItem,
  type CategoryVariableButton,
  type KavenegarTokenSlot,
  type SmsMessageCategoryItem,
} from "./types";

export interface TemplateFormValues {
  id?: string;
  key: string;
  title: string;
  templateName: string;
  kavenegarTemplateId?: string | null;
  clinicIdPrefix?: string | null;
  eventCategory: string;
  sourceType: 0 | 1;
  sendMethod: 1 | 2;
  fallBackMethod: 0 | 1 | 2 | 3;
  switchTTL?: number | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  primaryLineNumber?: string | null;
  secondaryLineNumber?: string | null;
  patternText: string;
  textMessage?: string | null;
  voiceMessage?: string | null;
  tokenMapping: Partial<Record<KavenegarTokenSlot, string>>;
  isActive: boolean;
}

interface TemplateFormCardProps {
  initialTemplate: AdminSmsTemplateItem | null;
  clinicOptions: { id: string; name: string }[];
  categories?: SmsMessageCategoryItem[];
  lockedCategoryKey?: string;
  onSubmitForm: (
    values: TemplateFormValues,
    sendToKavenegar: boolean
  ) => Promise<void>;
  onReset: () => void;
  isSubmitting: boolean;
}

const TOKEN_SLOTS: KavenegarTokenSlot[] = [
  "token",
  "token2",
  "token3",
  "token10",
  "token20",
];

export function TemplateFormCard({
  initialTemplate,
  clinicOptions,
  categories = DEFAULT_SMS_CATEGORIES,
  lockedCategoryKey,
  onSubmitForm,
  onReset,
  isSubmitting,
}: TemplateFormCardProps) {
  const defaultCategory =
    lockedCategoryKey ||
    initialTemplate?.eventCategory ||
    categories[0]?.key ||
    "APPOINTMENT";

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = React.useState(initialTemplate?.title || "");
  const [templateName, setTemplateName] = React.useState(
    initialTemplate?.templateName || ""
  );
  const [eventCategory, setEventCategory] =
    React.useState(defaultCategory);
  const [clinicIdPrefix, setClinicIdPrefix] = React.useState(
    initialTemplate?.clinicIdPrefix || ""
  );
  const [sourceType, setSourceType] = React.useState<0 | 1>(
    initialTemplate?.sourceType ?? 0
  );
  const [sendMethod, setSendMethod] = React.useState<1 | 2>(
    initialTemplate?.sendMethod ?? 1
  );
  const [fallBackMethod, setFallBackMethod] = React.useState<0 | 1 | 2 | 3>(
    initialTemplate?.fallBackMethod ?? 3
  );
  const [switchTTL, setSwitchTTL] = React.useState(
    initialTemplate?.switchTTL ? String(initialTemplate.switchTTL) : "2"
  );
  const [sourceUrl, setSourceUrl] = React.useState(
    initialTemplate?.sourceUrl || "https://clinito.ir"
  );
  const [sourceName, setSourceName] = React.useState(
    initialTemplate?.sourceName || "Clinito"
  );
  const [patternText, setPatternText] = React.useState(
    initialTemplate?.patternText ||
      "%token عزیز نوبت شما در کلینک %token2 در تاریخ %token3 درساعت %token10 ثبت شد شماره تماس: %token20"
  );
  const [tokenMapping, setTokenMapping] = React.useState<
    Partial<Record<KavenegarTokenSlot, string>>
  >(
    initialTemplate?.tokenMapping || {
      token: "clientName",
      token2: "clinicName",
      token3: "appointmentDate",
      token10: "appointmentTime",
      token20: "contactPhone",
    }
  );

  React.useEffect(() => {
    setTitle(initialTemplate?.title || "");
    setTemplateName(initialTemplate?.templateName || "");
    setEventCategory(
      lockedCategoryKey ||
        initialTemplate?.eventCategory ||
        categories[0]?.key ||
        "APPOINTMENT"
    );
    setClinicIdPrefix(initialTemplate?.clinicIdPrefix || "");
    setSourceType(initialTemplate?.sourceType ?? 0);
    setSendMethod(initialTemplate?.sendMethod ?? 1);
    setFallBackMethod(initialTemplate?.fallBackMethod ?? 3);
    setSwitchTTL(
      initialTemplate?.switchTTL ? String(initialTemplate.switchTTL) : "2"
    );
    setSourceUrl(initialTemplate?.sourceUrl || "https://clinito.ir");
    setSourceName(initialTemplate?.sourceName || "Clinito");
    setPatternText(
      initialTemplate?.patternText ||
        "%token عزیز نوبت شما در کلینک %token2 در تاریخ %token3 درساعت %token10 ثبت شد شماره تماس: %token20"
    );
    setTokenMapping(initialTemplate?.tokenMapping || {});
  }, [initialTemplate, lockedCategoryKey, categories]);

  const activeCategory = React.useMemo(
    () => categories.find((c) => c.key === eventCategory) || categories[0],
    [categories, eventCategory]
  );

  const selectedClinicName = React.useMemo(() => {
    if (!clinicIdPrefix) return null;
    return clinicOptions.find((c) => c.id === clinicIdPrefix)?.name || null;
  }, [clinicIdPrefix, clinicOptions]);

  const metrics = React.useMemo(
    () => calculatePersianSmsBreakdown(patternText),
    [patternText]
  );

  const previewFinalName = React.useMemo(() => {
    const cleanPrefix = (clinicIdPrefix || "").replace(/[^a-zA-Z0-9]/g, "");
    const cleanName = (templateName || "").replace(/[^a-zA-Z0-9]/g, "");
    if (!cleanName) return "";
    if (
      cleanPrefix &&
      !cleanName.toLowerCase().startsWith(cleanPrefix.toLowerCase())
    ) {
      return `${cleanPrefix}${cleanName}`;
    }
    return cleanName;
  }, [clinicIdPrefix, templateName]);

  function insertAtCursor(snippet: string) {
    const el = textareaRef.current;
    const currentValue = patternText;
    const start =
      el && typeof el.selectionStart === "number"
        ? el.selectionStart
        : currentValue.length;
    const end =
      el && typeof el.selectionEnd === "number"
        ? el.selectionEnd
        : currentValue.length;

    const before = currentValue.slice(0, start);
    const after = currentValue.slice(end);
    const needsLeadingSpace =
      before.length > 0 && !/\s$/.test(before) && !/^\s/.test(snippet);
    const needsTrailingSpace =
      after.length > 0 && !/^\s/.test(after) && !/\s$/.test(snippet);

    const inserted = `${needsLeadingSpace ? " " : ""}${snippet}${
      needsTrailingSpace ? " " : ""
    }`;
    const nextValue = `${before}${inserted}${after}`;
    const nextCaretPos = before.length + inserted.length;

    setPatternText(nextValue);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCaretPos, nextCaretPos);
      }
    });
  }

  function handleInsertCategoryButton(btn: CategoryVariableButton) {
    if (btn.isStaticText || btn.variableKey === "clinicName") {
      const staticClinicText =
        selectedClinicName || btn.sampleValue || btn.label;
      insertAtCursor(staticClinicText);
      return;
    }

    const placeholder =
      sendMethod === 1
        ? `%${btn.tokenSlot}`
        : `${btn.isNumeric ? "$" : "%"}` + btn.tokenSlot;

    setTokenMapping((prev) => ({
      ...prev,
      [btn.tokenSlot]: btn.variableKey,
    }));
    insertAtCursor(placeholder);
  }

  function buildPayload(): TemplateFormValues {
    const cleanedMapping: Partial<Record<KavenegarTokenSlot, string>> = {};
    for (const [slot, varKey] of Object.entries(tokenMapping)) {
      if (varKey && varKey !== "clinicName") {
        cleanedMapping[slot as KavenegarTokenSlot] = varKey;
      }
    }

    return {
      id:
        initialTemplate?.id && !initialTemplate.id.startsWith("default-tpl-")
          ? initialTemplate.id
          : undefined,
      key:
        initialTemplate?.key ||
        (previewFinalName || "template").toLowerCase(),
      title: title.trim(),
      templateName: previewFinalName,
      kavenegarTemplateId: initialTemplate?.kavenegarTemplateId || null,
      clinicIdPrefix: clinicIdPrefix || null,
      eventCategory: lockedCategoryKey || eventCategory || "APPOINTMENT",
      sourceType,
      sendMethod,
      fallBackMethod,
      switchTTL:
        fallBackMethod === 1 || fallBackMethod === 2
          ? Math.max(1, Math.min(5, Number(switchTTL) || 2))
          : null,
      sourceUrl: sourceUrl.trim() || null,
      sourceName: sourceName.trim() || null,
      patternText: patternText.trim(),
      textMessage:
        sendMethod === 1 || fallBackMethod === 1 ? patternText.trim() : null,
      voiceMessage:
        sendMethod === 2 || fallBackMethod === 2 ? patternText.trim() : null,
      tokenMapping: cleanedMapping,
      isActive: initialTemplate?.isActive ?? true,
    };
  }

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base font-semibold">
            {initialTemplate
              ? "ویرایش الگو"
              : activeCategory
              ? `ساخت الگو در دسته‌بندی «${activeCategory.title}»`
              : "ساخت الگوی جدید و ارسال به کاوه‌نگار"}
          </CardTitle>
          <CardDescription className="text-xs">
            تایید نهایی الگو توسط کاوه‌نگار انجام می‌شود؛ نام الگو انگلیسی و بدون فاصله یا _ است
          </CardDescription>
        </div>
        {initialTemplate && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="text-xs gap-1"
          >
            <RotateCcw className="size-3.5" />
            الگوی جدید
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">عنوان فارسی الگو *</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: ثبت نوبت"
              className="text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">دسته‌بندی الگو *</label>
            <select
              disabled={Boolean(lockedCategoryKey)}
              value={eventCategory}
              onChange={(e) => setEventCategory(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs disabled:opacity-70"
            >
              {categories.map((cat) => (
                <option key={cat.key} value={cat.key}>
                  {cat.title} ({cat.key})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">کلینیک مرتبط (اختیاری)</label>
            <select
              value={clinicIdPrefix}
              onChange={(e) => setClinicIdPrefix(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="">سراسری (بدون پیشوند کلینیک)</option>
              {clinicOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              نام انگلیسی الگو (بدون فاصله و _) *
            </label>
            <Input
              dir="ltr"
              value={templateName}
              onChange={(e) =>
                setTemplateName(e.target.value.replace(/[^A-Za-z0-9]/g, ""))
              }
              placeholder="AppointmentBooked"
              className="text-xs font-mono"
            />
            {previewFinalName && (
              <p
                className="text-[11px] font-mono text-muted-foreground"
                dir="ltr"
              >
                name: {previewFinalName}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">sourceType</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(Number(e.target.value) as 0 | 1)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value={0}>0 — وب‌سایت</option>
              <option value={1}>1 — اپلیکیشن موبایل</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">sendMethod</label>
            <select
              value={sendMethod}
              onChange={(e) => setSendMethod(Number(e.target.value) as 1 | 2)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value={1}>1 — پیامک</option>
              <option value={2}>2 — تماس صوتی</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">fallBackMethod</label>
            <select
              value={fallBackMethod}
              onChange={(e) =>
                setFallBackMethod(Number(e.target.value) as 0 | 1 | 2 | 3)
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value={3}>3 — غیرفعال</option>
              <option value={0}>0 — پیش‌فرض سیستم</option>
              <option value={1}>1 — پیامک</option>
              <option value={2}>2 — تماس صوتی</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">switchTTL (۱ تا ۵)</label>
            <Input
              type="number"
              min={1}
              max={5}
              dir="ltr"
              disabled={fallBackMethod !== 1 && fallBackMethod !== 2}
              value={switchTTL}
              onChange={(e) => setSwitchTTL(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">sourceUrl *</label>
            <Input
              dir="ltr"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="text-xs font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">sourceName *</label>
            <Input
              dir="ltr"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>

        {activeCategory && activeCategory.buttons.length > 0 && (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary" />
              دکمه‌های درج متغیر و متن ثابت دسته‌بندی «{activeCategory.title}»
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeCategory.buttons.map((btn) => (
                <Button
                  key={btn.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleInsertCategoryButton(btn)}
                  className="h-7 text-xs gap-1 rounded-full bg-background"
                >
                  <span>+ {btn.label}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {btn.isStaticText || btn.variableKey === "clinicName"
                      ? "متن ثابت"
                      : sendMethod === 1
                      ? `%${btn.tokenSlot}`
                      : `${btn.isNumeric ? "$" : "%"}` + btn.tokenSlot}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2.5">
          <div className="text-xs font-semibold">
            {sendMethod === 1
              ? "نگاشت پارامترهای سایت به توکن‌ها (در پیامک همه توکن‌ها % هستند)"
              : "نگاشت پارامترهای سایت به توکن‌ها (در تماس صوتی مقادیر عددی مثل OTP، موبایل و شارژ کیف پول با $ هستند)"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {TOKEN_SLOTS.map((slot) => {
              const selectedVarKey = tokenMapping[slot] || "";
              const selectedVar = SITE_SMS_VARIABLES.find(
                (v) => v.key === selectedVarKey
              );
              const placeholder = formatTokenPlaceholder(
                slot,
                selectedVarKey,
                sendMethod
              );
              return (
                <div
                  key={slot}
                  className="rounded-lg border border-border/60 bg-background p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[11px] font-bold text-primary">
                      {placeholder}
                    </span>
                    <button
                      type="button"
                      onClick={() => insertAtCursor(placeholder)}
                      className="text-[10px] underline text-muted-foreground hover:text-foreground"
                    >
                      درج
                    </button>
                  </div>
                  <select
                    value={selectedVarKey}
                    onChange={(e) =>
                      setTokenMapping((prev) => ({
                        ...prev,
                        [slot]: e.target.value,
                      }))
                    }
                    className="h-8 w-full rounded border border-input bg-muted/30 px-1.5 text-[11px]"
                  >
                    <option value="">انتخاب متغیر...</option>
                    {SITE_SMS_VARIABLES.map((v) => (
                      <option key={v.key} value={v.key}>
                        {v.label}
                        {sendMethod === 2 && v.isNumeric ? " ($ عدد)" : " (%)"}
                      </option>
                    ))}
                  </select>
                  {sendMethod === 2 && selectedVar?.isNumeric && (
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      خوانش عددی توسط ربات صوتی ($)
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium flex items-center gap-1.5">
              <Hash className="size-3.5 text-primary" />
              متن الگو (Text Input)
            </label>
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="outline" className="tabular-nums">
                {metrics.resolvedLength.toLocaleString("fa-IR")} کاراکتر
              </Badge>
              <Badge variant="secondary" className="tabular-nums">
                {metrics.partsCount.toLocaleString("fa-IR")} پیام حساب می‌شود
              </Badge>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            rows={4}
            value={patternText}
            onChange={(e) => setPatternText(e.target.value)}
            className="w-full rounded-xl border border-input bg-background p-3 text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <p className="text-[11px] text-muted-foreground">
            هر پیام فارسی ۷۰ کاراکتر است که ۶ کاراکتر آن مربوط به عبارت «لغو11» می‌باشد. دکمه‌های متن ثابت (مثل نام کلینیک) بدون توکن و به‌صورت متن مستقیم در پیام قرار می‌گیرند.
          </p>
        </div>
      </CardContent>

      <CardFooter className="border-t border-border/40 pt-3 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isSubmitting}
          onClick={() => onSubmitForm(buildPayload(), false)}
          className="gap-1.5 text-xs"
        >
          <Save className="size-3.5" />
          ذخیره پیش‌نویس محلی
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isSubmitting}
          onClick={() => onSubmitForm(buildPayload(), true)}
          className="gap-1.5 text-xs"
        >
          <Send className="size-3.5" />
          {isSubmitting
            ? "در حال ارسال به کاوه‌نگار..."
            : "ذخیره و ارسال به کاوه‌نگار"}
        </Button>
      </CardFooter>
    </Card>
  );
}
