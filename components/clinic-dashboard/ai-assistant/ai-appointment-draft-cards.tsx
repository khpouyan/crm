// components/clinic-dashboard/ai-assistant/ai-appointment-draft-cards.tsx
"use client";

import * as React from "react";
import {
  CalendarDays,
  CalendarX2,
  Clock,
  AlertTriangle,
  Loader2,
  X,
  User,
  MapPin,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Field, FieldLabel } from "@/components/ui/field";
import { DatePicker } from "@/components/ui/date-picker";
import { formatDate } from "@/lib/localization/persian-date";
import type {
  DraftAppointmentSlotOption,
  DraftCancelAppointmentPayload,
  DraftCreateAppointmentPayload,
} from "@/lib/ai/appointment-tools";

const APPT_START_MONTH = new Date(2024, 0, 1);
const APPT_END_MONTH = new Date(2032, 11, 29);
const APPT_CALENDAR_PROPS = {
  captionLayout: "dropdown" as const,
  startMonth: APPT_START_MONTH,
  endMonth: APPT_END_MONTH,
};

function parseIsoDateLocal(iso: string): Date | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
}

function formatLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AiAppointmentDraftCard({
  title,
  summary,
  payload,
  isConfirming,
  onChange,
  onConfirm,
  onCancel,
}: {
  title: string;
  summary: string;
  payload: DraftCreateAppointmentPayload;
  isConfirming: boolean;
  onChange: (next: DraftCreateAppointmentPayload) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dateValue = React.useMemo(
    () => parseIsoDateLocal(payload.dateIso),
    [payload.dateIso]
  );

  const isBlocked =
    payload.hasBlockingConflict && !payload.allowManualOverride;
  const canSubmit =
    !isConfirming &&
    !isBlocked &&
    Boolean(payload.dateIso) &&
    Boolean(payload.startTime.trim());

  function handleSelectSuggestedSlot(slot: DraftAppointmentSlotOption) {
    onChange({
      ...payload,
      startTime: slot.startTime,
      endTime: slot.endTime,
      arrivalTime: slot.arrivalTime,
      blockEndTime: slot.blockEndTime,
      spaceId: slot.spaceId ?? payload.spaceId,
      spaceName: slot.spaceName ?? payload.spaceName,
      hasBlockingConflict: false,
      allowManualOverride: false,
      conflictReasons: [],
    });
  }

  const serviceDisplay = payload.subServiceTitle
    ? `${payload.serviceTitle} — ${payload.subServiceTitle}`
    : payload.serviceTitle;

  return (
    <div className="rounded-xl border border-teal-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <CalendarDays className="size-4 text-teal-600 dark:text-teal-400" />
        <span>{title}</span>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{summary}</p>

      {/* اطلاعات کلیدی نوبت */}
      <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg border bg-muted/25 p-3 text-xs sm:grid-cols-2">
        <div className="flex items-center gap-1.5">
          <User className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">مراجع:</span>
          <strong className="text-foreground">{payload.clientName}</strong>
        </div>
        <div className="flex items-center gap-1.5">
          <CalendarDays className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">خدمت:</span>
          <strong className="text-foreground">{serviceDisplay}</strong>
        </div>
        {payload.therapistName && (
          <div className="flex items-center gap-1.5">
            <Stethoscope className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">درمانگر:</span>
            <span className="font-medium">{payload.therapistName}</span>
          </div>
        )}
        {payload.spaceName && (
          <div className="flex items-center gap-1.5">
            <MapPin className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">اتاق/فضا:</span>
            <span className="font-medium">{payload.spaceName}</span>
          </div>
        )}
      </div>

      {/* ویرایش تاریخ و ساعت */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field>
          <FieldLabel>تاریخ نوبت (شمسی) *</FieldLabel>
          <DatePicker
            calendarType="shamsi"
            value={dateValue}
            onValueChange={(nextDate) => {
              if (!nextDate) return;
              onChange({
                ...payload,
                dateIso: formatLocalDateIso(nextDate),
                dateJalali: formatDate(nextDate, "yyyy/MM/dd", {
                  calendarType: "shamsi",
                  digits: "en",
                }),
                hasBlockingConflict: false,
                conflictReasons: [],
              });
            }}
            placeholder="انتخاب تاریخ"
            className="w-full"
            calendarProps={APPT_CALENDAR_PROPS}
          />
        </Field>

        <Field>
          <FieldLabel>ساعت شروع (۲۴ ساعته) *</FieldLabel>
          <Input
            dir="ltr"
            value={payload.startTime}
            placeholder="16:00"
            onChange={(e) =>
              onChange({
                ...payload,
                startTime: e.target.value,
                hasBlockingConflict: false,
                conflictReasons: [],
              })
            }
          />
          {payload.endTime && !payload.hasBlockingConflict && (
            <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="size-3" />
              پایان تقریبی: {payload.endTime}
              {payload.arrivalTime && payload.arrivalTime !== payload.startTime
                ? ` • حضور مراجع: ${payload.arrivalTime}`
                : ""}
            </p>
          )}
        </Field>
      </div>

      {/* هشدارهای غیرمسدودکننده (مثلاً وضعیت آنکال) */}
      {payload.warnings.length > 0 && (
        <div className="mt-2.5 space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
          {payload.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* خطاهای تداخل و ساعت‌های آزاد پیشنهادی */}
      {payload.hasBlockingConflict && payload.conflictReasons.length > 0 && (
        <div className="mt-2.5 space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs">
          <div className="space-y-1 text-destructive">
            {payload.conflictReasons.map((r, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{r}</span>
              </div>
            ))}
          </div>

          {payload.suggestedSlots.length > 0 && (
            <div className="border-t border-destructive/20 pt-2">
              <div className="mb-1.5 text-[11px] font-semibold text-foreground">
                ساعت‌های آزاد پیشنهادی در {payload.dateJalali} (برای انتخاب کلیک کنید):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {payload.suggestedSlots.map((slot) => (
                  <Button
                    key={`${slot.startTime}-${slot.spaceId || ""}`}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 bg-background px-2 text-[11px] tabular-nums"
                    onClick={() => handleSelectSuggestedSlot(slot)}
                  >
                    <Clock className="size-3 text-teal-600" />
                    <span>{slot.startTime}</span>
                    {slot.isConditionalOnCall && (
                      <Badge variant="secondary" className="h-4 px-1 text-[9px]">
                        آنکال
                      </Badge>
                    )}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {payload.canOverrideManually && (
            <div className="space-y-2 border-t border-destructive/20 pt-2">
              <label className="flex cursor-pointer items-center justify-between gap-2 font-medium text-foreground">
                <span>ثبت دستی با هماهنگی ویژه (نادیده گرفتن تداخل)</span>
                <Switch
                  checked={payload.allowManualOverride}
                  onCheckedChange={(v) =>
                    onChange({ ...payload, allowManualOverride: Boolean(v) })
                  }
                />
              </label>
              {payload.allowManualOverride && (
                <Input
                  value={payload.overrideReason || ""}
                  placeholder="دلیل ثبت ویژه (مثلاً هماهنگی تلفنی با پزشک)"
                  onChange={(e) =>
                    onChange({ ...payload, overrideReason: e.target.value })
                  }
                />
              )}
            </div>
          )}
        </div>
      )}

      <Field className="mt-2.5">
        <FieldLabel>یادداشت نوبت (اختیاری)</FieldLabel>
        <Input
          value={payload.notes || ""}
          placeholder="توضیحات پذیرش..."
          onChange={(e) =>
            onChange({ ...payload, notes: e.target.value || undefined })
          }
        />
      </Field>

      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className="gap-1.5 sm:w-28"
          disabled={isConfirming}
          onClick={onCancel}
        >
          <X className="size-4" />
          انصراف
        </Button>
        <Button
          type="button"
          className="flex-1 gap-1.5"
          disabled={!canSubmit}
          onClick={onConfirm}
        >
          {isConfirming && <Loader2 className="size-4 animate-spin" />}
          {payload.appointmentId
            ? "تایید و ذخیره تغییرات نوبت"
            : "تایید و ثبت نهایی نوبت"}
        </Button>
      </div>
    </div>
  );
}

export function AiCancelAppointmentDraftCard({
  title,
  summary,
  payload,
  isConfirming,
  onChange,
  onConfirm,
  onCancel,
}: {
  title: string;
  summary: string;
  payload: DraftCancelAppointmentPayload;
  isConfirming: boolean;
  onChange: (next: DraftCancelAppointmentPayload) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const hasPaidDeposit =
    payload.depositAmount > 0 && payload.depositStatus === "PAID";
  const depositActionText =
    payload.depositPolicy === "WALLET_CREDIT"
      ? "به کیف پول مراجع منتقل می‌شود"
      : payload.depositPolicy === "REFUND"
      ? "در صف استرداد قرار می‌گیرد"
      : "طبق سیاست کلینیک ضبط (سوخت) می‌شود";

  return (
    <div className="rounded-xl border border-rose-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <CalendarX2 className="size-4 text-rose-600" />
        <span>{title}</span>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{summary}</p>

      <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg border bg-muted/25 p-3 text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">مراجع: </span>
          <strong>{payload.clientName}</strong>
        </div>
        <div>
          <span className="text-muted-foreground">خدمت: </span>
          <strong>{payload.serviceLabel}</strong>
        </div>
        <div>
          <span className="text-muted-foreground">تاریخ و ساعت: </span>
          <strong className="tabular-nums">
            {payload.dateJalali} — {payload.startTime} تا {payload.endTime}
          </strong>
        </div>
        {payload.therapistName && (
          <div>
            <span className="text-muted-foreground">درمانگر: </span>
            <span className="font-medium">{payload.therapistName}</span>
          </div>
        )}
      </div>

      {hasPaidDeposit && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            این نوبت دارای{" "}
            <strong>
              {payload.depositAmount.toLocaleString("fa-IR")} تومان
            </strong>{" "}
            بیعانه پرداخت‌شده است که پس از لغو، {depositActionText}.
          </span>
        </div>
      )}

      <Field>
        <FieldLabel>علت لغو نوبت</FieldLabel>
        <Input
          value={payload.cancellationReason}
          placeholder="مثلاً درخواست مراجع، تغییر برنامه پزشک..."
          onChange={(e) =>
            onChange({ ...payload, cancellationReason: e.target.value })
          }
        />
      </Field>

      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className="gap-1.5 sm:w-28"
          disabled={isConfirming}
          onClick={onCancel}
        >
          <X className="size-4" />
          انصراف
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="flex-1 gap-1.5"
          disabled={isConfirming}
          onClick={onConfirm}
        >
          {isConfirming && <Loader2 className="size-4 animate-spin" />}
          تایید و لغو نوبت
        </Button>
      </div>
    </div>
  );
}
