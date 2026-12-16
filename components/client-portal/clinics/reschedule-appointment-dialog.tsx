"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { toastManager } from "@/components/ui/toast";
import { toPersianDigits } from "@/lib/localization/persian-date";
import type { AvailableSlotSuggestion } from "@/lib/domain/scheduling/availability";
import {
  getClientAvailableSlotsAction,
  requestAppointmentRescheduleAction,
} from "@/app/dashboard/(portal)/clinics/[clinicId]/actions";

export interface RescheduleTargetAppointment {
  id: string;
  serviceId: string;
  subServiceId: string | null;
  therapistId: string | null;
  serviceTitle: string;
}

interface RescheduleAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  appointment: RescheduleTargetAppointment | null;
}

export function RescheduleAppointmentDialog({
  open,
  onOpenChange,
  clinicId,
  appointment,
}: RescheduleAppointmentDialogProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [slots, setSlots] = useState<AvailableSlotSuggestion[]>([]);
  const [blockingReasons, setBlockingReasons] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open || !appointment || !selectedDate) {
      setSlots([]);
      setBlockingReasons([]);
      setSelectedTime(null);
      return;
    }

    let cancelled = false;
    setLoadingSlots(true);
    setSelectedTime(null);

    getClientAvailableSlotsAction({
      clinicId,
      serviceId: appointment.serviceId,
      subServiceId: appointment.subServiceId,
      therapistId: appointment.therapistId,
      dateIso: selectedDate.toISOString(),
    }).then((res) => {
      if (cancelled) return;
      setLoadingSlots(false);
      if (!res.success) {
        setSlots([]);
        setBlockingReasons([res.error || "خطا در بررسی زمان‌های آزاد"]);
        return;
      }
      setSlots(res.slots ?? []);
      setBlockingReasons(res.blockingReasons ?? []);
    });

    return () => {
      cancelled = true;
    };
  }, [open, clinicId, appointment, selectedDate]);

  const handleSubmit = () => {
    if (!appointment || !selectedDate || !selectedTime) return;

    startTransition(async () => {
      const res = await requestAppointmentRescheduleAction({
        clinicId,
        appointmentId: appointment.id,
        requestedDateIso: selectedDate.toISOString(),
        requestedStartTime: selectedTime,
        reason,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "ثبت درخواست ناموفق بود",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "درخواست جابه‌جایی ثبت شد",
        description: "درخواست شما برای کلینیک ارسال شد و پس از تایید به شما اطلاع داده می‌شود.",
      });
      onOpenChange(false);
      setReason("");
      setSelectedDate(null);
      setSelectedTime(null);
      router.refresh();
    });
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} drawerPosition="bottom">
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>درخواست جابه‌جایی نوبت</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            تاریخ و ساعت جدید پیشنهادی خود برای «{appointment?.serviceTitle}» را انتخاب کنید.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
          <FieldGroup className="space-y-4">
            <Field>
              <FieldLabel>تاریخ جدید پیشنهادی (شمسی)</FieldLabel>
              <DatePicker
                calendarType="shamsi"
                value={selectedDate}
                onValueChange={setSelectedDate}
                placeholder="انتخاب تاریخ جدید"
                className="w-full"
                disabled={isPending}
              />
            </Field>

            {selectedDate && (
              <div className="space-y-2">
                <p className="text-xs font-semibold">ساعات آزاد موجود:</p>
                {loadingSlots ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-border py-6 text-xs text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    در حال بررسی زمان‌های خالی...
                  </div>
                ) : slots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                    {blockingReasons[0] || "در این تاریخ زمان خالی یافت نشد."}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => (
                      <Button
                        key={`${slot.startTime}-${slot.spaceId ?? "any"}`}
                        type="button"
                        size="sm"
                        variant={selectedTime === slot.startTime ? "default" : "outline"}
                        onClick={() => setSelectedTime(slot.startTime)}
                        className="gap-1 font-mono text-xs tabular-nums"
                      >
                        <Clock className="size-3" />
                        {toPersianDigits(slot.startTime)}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Field>
              <FieldLabel htmlFor="reschedule-reason">علت جابه‌جایی (اختیاری)</FieldLabel>
              <Textarea
                id="reschedule-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="توضیح کوتاه برای پذیرش کلینیک..."
                disabled={isPending}
              />
            </Field>
          </FieldGroup>
        </ResponsiveDialogPanel>

        <ResponsiveDialogFooter>
          <ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              انصراف
            </Button>
          </ResponsiveDialogDesktopOnly>

          <Button
            type="button"
            className="w-full gap-1.5 sm:w-auto"
            onClick={handleSubmit}
            disabled={isPending || !selectedTime}
          >
            <RefreshCw className="size-4" />
            {isPending ? "در حال ارسال..." : "ارسال درخواست جابه‌جایی"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
