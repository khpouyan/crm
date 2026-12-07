// components/clinic-dashboard/sms/SystemCategoryDetailClient.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Plus,
  Crown,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  createClinicCustomSystemMessageAction,
  deleteClinicCustomSystemMessageAction,
  setActiveClinicSystemMessageAction,
} from "@/app/clinic-dashboard/(dashboard)/sms/actions";
import {
  buildClinicPrefixedTemplateName,
  findDuplicateTokensInText,
  getTokenButtonLabel,
  resolveClinicNameInText,
  resolveClinicStaticButtonValue,
  type ClinicProfileInfo,
  type ClinicSystemCategoryCardData,
  type ClinicSystemMessageItem,
} from "./clinic-sms-utils";
import type { KavenegarTokenSlot } from "@/components/admin-dashboard/sms/types";

interface SystemCategoryDetailClientProps {
  clinic: ClinicProfileInfo;
  category: ClinicSystemCategoryCardData;
  messages: ClinicSystemMessageItem[];
}

function FormattedClinicMessagePreview({
  patternText,
  clinicName,
  categoryButtons,
  tokenMapping,
}: {
  patternText: string;
  clinicName: string;
  categoryButtons: ClinicSystemCategoryCardData["buttons"];
  tokenMapping?: Partial<Record<KavenegarTokenSlot, string>>;
}) {
  const resolvedText = resolveClinicNameInText(patternText, clinicName);
  const lines = resolvedText.split(/\r?\n/);

  return (
    <div className="rounded-lg border border-dashed border-primary/30 bg-muted/20 p-3.5 text-xs leading-loose space-y-1.5">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={lineIdx} className="h-3" />;
        }

        const parts = line.split(/([$%]token(?:20|10|2|3)?\b)/g);

        return (
          <div
            key={lineIdx}
            className="flex flex-wrap items-center gap-1 min-h-6"
          >
            {parts.map((part, partIdx) => {
              if (!part) return null;
              const tokenMatch = /^[$%]?(token(?:20|10|2|3)?)$/.exec(part);
              if (tokenMatch) {
                const slot = tokenMatch[1] as KavenegarTokenSlot;
                const label = getTokenButtonLabel(
                  slot,
                  categoryButtons,
                  tokenMapping
                );
                return (
                  <span
                    key={partIdx}
                    className="inline-flex items-center rounded-md border border-primary/35 bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary mx-0.5"
                  >
                    {label}
                  </span>
                );
              }
              return (
                <span key={partIdx} className="whitespace-pre-wrap">
                  {part}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function SystemCategoryDetailClient({
  clinic,
  category,
  messages,
}: SystemCategoryDetailClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [sendMethod, setSendMethod] = React.useState<1 | 2>(1);
  const [patternText, setPatternText] = React.useState("");
  const [activateNow, setActivateNow] = React.useState(true);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const defaultAdminMessages = React.useMemo(
    () => messages.filter((m) => m.isDefaultAdmin),
    [messages]
  );
  const customMessages = React.useMemo(
    () => messages.filter((m) => !m.isDefaultAdmin),
    [messages]
  );

  const hasAnyActiveCustom = customMessages.some((m) => m.isActive);

  const duplicates = React.useMemo(
    () => findDuplicateTokensInText(patternText),
    [patternText]
  );

  const effectiveClinicPreviewText = React.useMemo(
    () => resolveClinicNameInText(patternText, clinic.name),
    [patternText, clinic.name]
  );

  const charCount = effectiveClinicPreviewText.length;
  const partsCount =
    charCount === 0 ? 0 : Math.max(1, Math.ceil((charCount + 6) / 70));

  function insertAtCursor(snippet: string) {
    const el = textareaRef.current;
    const start =
      el && typeof el.selectionStart === "number"
        ? el.selectionStart
        : patternText.length;
    const end =
      el && typeof el.selectionEnd === "number"
        ? el.selectionEnd
        : patternText.length;

    const before = patternText.slice(0, start);
    const after = patternText.slice(end);
    const needsLeading =
      before.length > 0 && !/\s$/.test(before) && !/^\s/.test(snippet);
    const needsTrailing =
      after.length > 0 && !/^\s/.test(after) && !/\s$/.test(snippet);

    const inserted = `${needsLeading ? " " : ""}${snippet}${
      needsTrailing ? " " : ""
    }`;
    const nextVal = `${before}${inserted}${after}`;
    const nextPos = before.length + inserted.length;

    setPatternText(nextVal);
    setFormError(null);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  }

  function handleButtonClick(btn: ClinicSystemCategoryCardData["buttons"][number]) {
    if (btn.isStaticText || btn.variableKey === "clinicName") {
      const clinicRealValue = resolveClinicStaticButtonValue(
        btn.variableKey,
        clinic,
        btn.sampleValue
      );
      const resolved = resolveClinicNameInText(clinicRealValue, clinic.name);
      insertAtCursor(resolved);
      return;
    }

    const tokenPrefix = sendMethod === 2 && btn.isNumeric ? "$" : "%";
    insertAtCursor(`${tokenPrefix}${btn.tokenSlot}`);
  }

  async function handleCreateMessage(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (duplicates.length > 0) {
      setFormError(
        `در متن پیام از توکن تکراری (${duplicates
          .map((d) => `%${d}`)
          .join(" ، ")}) استفاده شده است.`
      );
      return;
    }

    setIsSaving(true);
    try {
      const res = await createClinicCustomSystemMessageAction({
        categoryKey: category.key,
        title: title.trim(),
        patternText: resolveClinicNameInText(patternText.trim(), clinic.name),
        sendMethod,
        activateNow,
      });

      if (!res.success) {
        setFormError(res.error || "خطا در ثبت پیام سیستمی");
        return;
      }

      toast.success("پیام سیستمی جدید ثبت شد.");
      setModalOpen(false);
      setTitle("");
      setPatternText("");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSetActive(msg: ClinicSystemMessageItem) {
    setBusyId(msg.id);
    try {
      const res = await setActiveClinicSystemMessageAction({
        categoryKey: category.key,
        templateId: msg.id,
        isDefaultAdmin: msg.isDefaultAdmin,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در فعال‌سازی پیام");
        return;
      }
      toast.success("پیام فعال در این دسته به‌روزرسانی شد.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCustom(msg: ClinicSystemMessageItem) {
    setBusyId(msg.id);
    try {
      const res = await deleteClinicCustomSystemMessageAction(
        msg.id,
        category.key
      );
      if (!res.success) {
        toast.error(res.error || "خطا در حذف پیام");
        return;
      }
      toast.success("پیام سفارشی حذف شد.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const previewKavenegarName = buildClinicPrefixedTemplateName(
    clinic.id,
    title.replace(/[^A-Za-z0-9]/g, "") || "CustomMsg"
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto w-full pb-24" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Link
            href="/clinic-dashboard/sms/system-messages"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
          >
            <ArrowRight className="size-3.5" />
            پیام‌ها
          </Link>
          <span>/</span>
          <span>پیام سیستمی {category.title}</span>
        </div>
      </div>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold">
            راهنمای استفاده از پیام‌های سیستمی
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
            <span>فقط یک پیام می‌تواند در هر زمان فعال باشد.</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-amber-600 shrink-0" />
            <span>
              پیام پیش‌فرض ساخته‌شده توسط ادمین همیشه وجود دارد و قابل ویرایش یا حذف نیست.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Plus className="size-3.5 text-primary shrink-0" />
            <span>
              با دکمه «+» در پایین صفحه می‌توانید پیام سفارشی جدید بسازید؛ در متن پیام هیچ توکنی نباید تکراری باشد.
            </span>
          </div>
        </CardContent>
      </Card>

      {defaultAdminMessages.map((msg) => {
        const isCurrentlyActive = msg.isActive && !hasAnyActiveCustom;
        return (
          <Card
            key={msg.id}
            className="border-primary/30 shadow-xs space-y-3 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">{msg.title}</span>
                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-0 gap-1 text-[11px]">
                  <Crown className="size-3" />
                  پیام پیش‌فرض
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <Badge
                  className={
                    isCurrentlyActive
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-0"
                      : "bg-muted text-muted-foreground border-0"
                  }
                >
                  {isCurrentlyActive ? "فعال" : "غیرفعال"}
                </Badge>
                {!isCurrentlyActive && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === msg.id}
                    onClick={() => handleSetActive(msg)}
                    className="h-7 text-xs"
                  >
                    فعال‌سازی پیش‌فرض
                  </Button>
                )}
              </div>
            </div>

            <FormattedClinicMessagePreview
              patternText={msg.patternText}
              clinicName={clinic.name}
              categoryButtons={category.buttons}
              tokenMapping={msg.tokenMapping}
            />

            <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
              <Crown className="size-3.5 shrink-0" />
              <span>این پیام پیش‌فرض ادمین است و قابل ویرایش یا حذف نیست.</span>
            </div>
          </Card>
        );
      })}

      {customMessages.map((msg) => (
        <Card key={msg.id} className="border-border/60 shadow-xs space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm">{msg.title}</span>
              <Badge variant="secondary" className="text-[11px]">
                سفارشی
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                {msg.templateName}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={msg.isActive}
                disabled={busyId === msg.id}
                onClick={() => handleSetActive(msg)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  msg.isActive ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block size-5 transform rounded-full bg-background shadow-xs transition-transform ${
                    msg.isActive ? "-translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busyId === msg.id}
                onClick={() => handleDeleteCustom(msg)}
                className="size-8 text-destructive hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>

          <FormattedClinicMessagePreview
            patternText={msg.patternText}
            clinicName={clinic.name}
            categoryButtons={category.buttons}
            tokenMapping={msg.tokenMapping}
          />
        </Card>
      ))}

      <Button
        type="button"
        size="icon"
        onClick={() => {
          setFormError(null);
          setModalOpen(true);
        }}
        className="fixed bottom-6 left-6 z-40 size-13 rounded-full shadow-lg"
        title="افزودن پیام سیستمی"
      >
        <Plus className="size-6" />
      </Button>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border bg-background p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold">
                افزودن پیام سیستمی ({category.title})
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreateMessage} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">عنوان *</label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: پیام تایید نوبت"
                    className="text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">نوع پیام</label>
                  <select
                    value={sendMethod}
                    onChange={(e) =>
                      setSendMethod(Number(e.target.value) as 1 | 2)
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value={1}>پیام متنی</option>
                    <option value={2}>پیام صوتی</option>
                  </select>
                </div>
              </div>

              <div
                className="text-[11px] text-muted-foreground font-mono"
                dir="ltr"
              >
                Kavenegar name: {previewKavenegarName}
              </div>

              <div className="rounded-xl border bg-muted/20 p-3 space-y-2.5">
                <div className="text-xs font-semibold">محتوای پیام</div>
                <div className="flex flex-wrap gap-1.5">
                  {category.buttons.map((btn) => (
                    <Button
                      key={btn.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleButtonClick(btn)}
                      className="h-7 text-xs gap-1 rounded-full bg-background"
                    >
                      <span>+ {btn.label}</span>
                      {(btn.isStaticText || btn.variableKey === "clinicName") && (
                        <span className="text-[10px] text-emerald-600">
                          ({clinic.name})
                        </span>
                      )}
                    </Button>
                  ))}
                </div>

                <textarea
                  ref={textareaRef}
                  required
                  rows={4}
                  value={patternText}
                  onChange={(e) => {
                    setPatternText(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="متن پیام خود را وارد کنید..."
                  className="w-full rounded-xl border border-input bg-background p-3 text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />

                <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>{charCount.toLocaleString("fa-IR")} کاراکتر</span>
                  <span>{partsCount.toLocaleString("fa-IR")} پیام</span>
                </div>
              </div>

              {formError && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {formError}
                </div>
              )}

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateNow}
                  onChange={(e) => setActivateNow(e.target.checked)}
                />
                <span>این پیام بلافاصله به‌عنوان پیام فعال این دسته انتخاب شود</span>
              </label>

              <Button
                type="submit"
                disabled={isSaving}
                className="w-full text-xs"
              >
                {isSaving ? "در حال افزودن..." : "افزودن"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
