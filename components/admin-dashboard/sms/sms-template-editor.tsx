// components/admin-dashboard/sms/SmsTemplateEditor.tsx
"use client";

import * as React from "react";
import { Sparkles, Save, RotateCcw, Hash } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  SITE_SMS_VARIABLES,
  calculatePersianSmsBreakdown,
  formatTokenPlaceholder,
  type AdminSmsTemplateItem,
  type KavenegarTokenSlot,
  type SmsApprovalStatus,
} from "./types";

interface SmsTemplateEditorProps {
  initialTemplate: AdminSmsTemplateItem | null;
  onSave: (payload: Omit<AdminSmsTemplateItem, "id">) => Promise<void>;
  onCancelEdit: () => void;
  isSaving: boolean;
}

const TOKEN_SLOTS: KavenegarTokenSlot[] = [
  "token",
  "token2",
  "token3",
  "token10",
  "token20",
];

export function SmsTemplateEditor({
  initialTemplate,
  onSave,
  onCancelEdit,
  isSaving,
}: SmsTemplateEditorProps) {
  const [key, setKey] = React.useState(initialTemplate?.key || "");
  const [title, setTitle] = React.useState(initialTemplate?.title || "");
  const [templateName, setTemplateName] = React.useState(
    initialTemplate?.templateName || ""
  );
  const [eventCategory, setEventCategory] = React.useState(
    initialTemplate?.eventCategory || "APPOINTMENT"
  );
  const [sourceType, setSourceType] = React.useState<0 | 1>(
    initialTemplate?.sourceType ?? 0
  );
  const [sendMethod, setSendMethod] = React.useState<1 | 2>(
    initialTemplate?.sendMethod ?? 1
  );
  const [fallBackMethod, setFallBackMethod] = React.useState<0 | 1 | 2 | 3>(
    initialTemplate?.fallBackMethod ?? 0
  );
  const [approvalStatus, setApprovalStatus] = React.useState<SmsApprovalStatus>(
    initialTemplate?.approvalStatus || "PendingReview"
  );
  const [patternText, setPatternText] = React.useState(
    initialTemplate?.patternText ||
      "%token عزیز نوبت شما در کلینک %token2 در تاریخ %token3 درساعت $token10 ثبت شد شماره تماس: $token20"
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
  const [isActive, setIsActive] = React.useState(initialTemplate?.isActive ?? true);

  React.useEffect(() => {
    if (initialTemplate) {
      setKey(initialTemplate.key);
      setTitle(initialTemplate.title);
      setTemplateName(initialTemplate.templateName);
      setEventCategory(initialTemplate.eventCategory);
      setSourceType(initialTemplate.sourceType);
      setSendMethod(initialTemplate.sendMethod);
      setFallBackMethod(initialTemplate.fallBackMethod);
      setApprovalStatus(initialTemplate.approvalStatus);
      setPatternText(initialTemplate.patternText);
      setTokenMapping(initialTemplate.tokenMapping || {});
      setIsActive(initialTemplate.isActive);
    } else {
      setKey("");
      setTitle("");
      setTemplateName("");
      setEventCategory("APPOINTMENT");
      setSourceType(0);
      setSendMethod(1);
      setFallBackMethod(0);
      setApprovalStatus("PendingReview");
      setPatternText(
        "%token عزیز نوبت شما در کلینک %token2 در تاریخ %token3 درساعت $token10 ثبت شد شماره تماس: $token20"
      );
      setTokenMapping({
        token: "clientName",
        token2: "clinicName",
        token3: "appointmentDate",
        token10: "appointmentTime",
        token20: "contactPhone",
      });
      setIsActive(true);
    }
  }, [initialTemplate]);

  const metrics = React.useMemo(
    () => calculatePersianSmsBreakdown(patternText),
    [patternText]
  );

  function handleInsertToken(slot: KavenegarTokenSlot) {
    const varKey = tokenMapping[slot];
    const tokenString = formatTokenPlaceholder(slot, varKey);
    setPatternText((prev) => `${prev ? `${prev} ` : ""}${tokenString}`);
  }

  function handleMapVariableToSlot(slot: KavenegarTokenSlot, variableKey: string) {
    setTokenMapping((prev) => ({
      ...prev,
      [slot]: variableKey,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !templateName.trim() || !patternText.trim()) return;

    await onSave({
      key:
        key.trim() ||
        templateName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, "_"),
      title: title.trim(),
      templateName: templateName.trim(),
      eventCategory,
      sourceType,
      sendMethod,
      fallBackMethod,
      approvalStatus,
      patternText: patternText.trim(),
      tokenMapping,
      isActive,
    });
  }

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            {initialTemplate ? "ویرایش الگوی پیام آماده" : "ایجاد الگوی پیام آماده جدید"}
          </CardTitle>
          <CardDescription className="text-xs">
            نگاشت متغیرهای سایت به توکن‌های کاوه‌نگار (% برای متن، $ برای اعداد مثل شماره تماس)
          </CardDescription>
        </div>
        {initialTemplate && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancelEdit}
            className="text-xs gap-1"
          >
            <RotateCcw className="size-3.5" />
            الگوی جدید
          </Button>
        )}
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">عنوان نمایشی الگو *</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: تایید نوبت کلینیک"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">نام قالب در کاوه‌نگار (template) *</label>
              <Input
                required
                dir="ltr"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="appointment-booked"
                className="text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">کلید سیستمی رویداد</label>
              <Input
                dir="ltr"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="appointment_booked"
                className="text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">نوع منبع (sourceType)</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(Number(e.target.value) as 0 | 1)}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value={0}>۰ — وب‌سایت</option>
                <option value={1}>۱ — اپلیکیشن موبایل</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">روش اصلی ارسال (sendMethod)</label>
              <select
                value={sendMethod}
                onChange={(e) => setSendMethod(Number(e.target.value) as 1 | 2)}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value={1}>۱ — پیامک</option>
                <option value={2}>۲ — تماس صوتی</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">روش جایگزین (fallBackMethod)</label>
              <select
                value={fallBackMethod}
                onChange={(e) =>
                  setFallBackMethod(Number(e.target.value) as 0 | 1 | 2 | 3)
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value={0}>۰ — پیش‌فرض سیستم</option>
                <option value={1}>۱ — پیامک</option>
                <option value={2}>۲ — تماس صوتی</option>
                <option value={3}>۳ — غیرفعال</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">وضعیت تایید (approvalStatus)</label>
              <select
                value={approvalStatus}
                onChange={(e) =>
                  setApprovalStatus(e.target.value as SmsApprovalStatus)
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="PendingReview">PendingReview (در انتظار تایید)</option>
                <option value="Approved">Approved (تایید شده)</option>
                <option value="Rejected">Rejected (رد شده)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2.5">
            <div className="text-xs font-semibold">
              نگاشت پارامترهای سایت به توکن‌های کاوه‌نگار
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {TOKEN_SLOTS.map((slot) => {
                const selectedVarKey = tokenMapping[slot] || "";
                const placeholderPreview = formatTokenPlaceholder(slot, selectedVarKey);
                return (
                  <div
                    key={slot}
                    className="rounded-lg border border-border/60 bg-background p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-bold text-primary">
                        {placeholderPreview}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleInsertToken(slot)}
                        className="text-[10px] underline text-muted-foreground hover:text-foreground"
                      >
                        درج در متن
                      </button>
                    </div>
                    <select
                      value={selectedVarKey}
                      onChange={(e) =>
                        handleMapVariableToSlot(slot, e.target.value)
                      }
                      className="h-8 w-full rounded border border-input bg-muted/30 px-1.5 text-[11px]"
                    >
                      <option value="">انتخاب متغیر سایت...</option>
                      {SITE_SMS_VARIABLES.map((v) => (
                        <option key={v.key} value={v.key}>
                          {v.label} ({v.isNumeric ? "$" : "%"})
                        </option>
                      ))}
                    </select>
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
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="outline" className="tabular-nums">
                  {metrics.resolvedLength.toLocaleString("fa-IR")} کاراکتر
                </Badge>
                <Badge variant="secondary" className="tabular-nums">
                  {metrics.partsCount.toLocaleString("fa-IR")} پیام حساب می‌شود
                </Badge>
              </div>
            </div>

            <textarea
              rows={4}
              required
              value={patternText}
              onChange={(e) => setPatternText(e.target.value)}
              className="w-full rounded-xl border border-input bg-background p-3 text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="متن الگو را بنویسید و از توکن‌های %token یا $token استفاده کنید..."
            />

            <p className="text-[11px] text-muted-foreground">
              هر پیام فارسی ۷۰ کاراکتر است که ۶ کاراکتر آن مربوط به عبارت «لغو11» می‌باشد (ظرفیت مفید پیام اول: ۶۴ کاراکتر؛ برای اعداد مثل شماره تماس از $token استفاده کنید).
            </p>
          </div>
        </CardContent>

        <CardFooter className="border-t border-border/40 pt-4 flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-input"
            />
            <span>الگو در سامانه فعال باشد</span>
          </label>

          <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5 text-xs">
            <Save className="size-3.5" />
            {isSaving ? "در حال ذخیره..." : "ذخیره الگو"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
