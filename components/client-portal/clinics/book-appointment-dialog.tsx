"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  bookClientAppointmentAction,
  getClientAvailableSlotsAction,
} from "@/app/dashboard/(portal)/clinics/[clinicId]/actions";

export interface BookableServiceOption {
  id: string;
  title: string;
  subServices: Array<{ id: string; title: string; price: number }>;
}

export interface BookableTherapistOption {
  id: string;
  name: string;
}

interface BookAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  clinicName: string;
  services: BookableServiceOption[];
  therapists: BookableTherapistOption[];
}

export function BookAppointmentDialog({
  open,
  onOpenChange,
  clinicId,
  clinicName,
  services,
  therapists,
}: BookAppointmentDialogProps) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "NONE");
  const [subServiceId, setSubServiceId] = useState("NONE");
  const [therapistId, setTherapistId] = useState("NONE");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [slots, setSlots] = useState<AvailableSlotSuggestion[]>([]);
  const [blockingReasons, setBlockingReasons] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] =
    useState<AvailableSlotSuggestion | null>(null);
  const [notes, setNotes] = useState("");
  const [isPending, startTransition] = useTransition();

  const activeService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId]
  );

  const serviceItems = useMemo(
    () => [
      { value: "NONE", label: "انتخاب خدمت" },
      ...services.map((s) => ({ value: s.id, label: s.title })),
    ],
    [services]
  );

  const subServiceItems = useMemo(
    () => [
      { value: "NONE", label: "بدون زیرخدمت خاص" },
      ...(activeService?.subServices ?? []).map((ss) => ({
        value: ss.id,
        label: ss.title,
      })),
    ],
    [activeService]
  );

  const therapistItems = useMemo(
    () => [
      { value: "NONE", label: "فرقی نمی‌کند (اولین پزشک آزاد)" },
      ...therapists.map((t) => ({ value: t.id, label: t.name })),
    ],
    [therapists]
  );

  useEffect(() => {
    setSubServiceId("NONE");
  }, [serviceId]);

  useEffect(() => {
    if (!open || !selectedDate || !serviceId || serviceId === "NONE") {
      setSlots([]);
      setBlockingReasons([]);
      setSelectedSlot(null);
      return;
    }

    let cancelled = false;
    setLoadingSlots(true);
    setSelectedSlot(null);

    getClientAvailableSlotsAction({
      clinicId,
      serviceId,
      subServiceId,
      therapistId,
      dateIso: selectedDate.toISOString(),
    }).then((res) => {
      if (cancelled) return;
      setLoadingSlots(false);
      if (!res.success) {
        setSlots([]);
        setBlockingReasons([res.error || "خطا در دریافت زمان‌های آزاد"]);
        return;
      }
      setSlots(res.slots ?? []);
      setBlockingReasons(res.blockingReasons ?? []);
    });

    return () => {
      cancelled = true;
    };
  }, [open, clinicId, serviceId, subServiceId, therapistId, selectedDate]);

  const handleBook = () => {
    if (!selectedDate || !selectedSlot || serviceId === "NONE") return;

    startTransition(async () => {
      const res = await bookClientAppointmentAction({
        clinicId,
        serviceId,
        subServiceId,
        therapistId: selectedSlot.therapistId ?? therapistId,
        spaceId: selectedSlot.spaceId,
        dateIso: selectedDate.toISOString(),
        startTime: selectedSlot.startTime,
        notes,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "ثبت نوبت ناموفق بود",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "نوبت ثبت شد",
        description: `درخواست نوبت ساعت ${toPersianDigits(
          selectedSlot.startTime
        )} در «${clinicName}» ثبت شد.`,
      });
      onOpenChange(false);
      setNotes("");
      setSelectedSlot(null);
      router.refresh();
    });
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} drawerPosition="bottom">
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>رزرو نوبت جدید</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            خدمت و تاریخ موردنظر خود را در «{clinicName}» انتخاب کنید تا زمان‌های آزاد نمایش داده شود.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
          <FieldGroup className="space-y-4">
            <Field>
              <FieldLabel>خدمت</FieldLabel>
              <Select
                value={serviceId}
                items={serviceItems}
                onValueChange={(v) => setServiceId(v || "NONE")}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="انتخاب خدمت" />
                </SelectTrigger>
                <SelectContent>
                  {serviceItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {activeService && activeService.subServices.length > 0 && (
              <Field>
                <FieldLabel>زیرخدمت (اختیاری)</FieldLabel>
                <Select
                  value={subServiceId}
                  items={subServiceItems}
                  onValueChange={(v) => setSubServiceId(v || "NONE")}
                  disabled={isPending}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {subServiceItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            {therapists.length > 0 && (
              <Field>
                <FieldLabel>پزشک / تراپیست (اختیاری)</FieldLabel>
                <Select
                  value={therapistId}
                  items={therapistItems}
                  onValueChange={(v) => setTherapistId(v || "NONE")}
                  disabled={isPending}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {therapistItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <Field>
              <FieldLabel>تاریخ نوبت (شمسی)</FieldLabel>
              <DatePicker
                calendarType="shamsi"
                value={selectedDate}
                onValueChange={setSelectedDate}
                placeholder="انتخاب تاریخ"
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
                    {blockingReasons[0] ||
                      "در این تاریخ زمان خالی یافت نشد. لطفاً روز دیگری انتخاب کنید."}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => {
                      const active =
                        selectedSlot?.startTime === slot.startTime &&
                        selectedSlot?.spaceId === slot.spaceId;
                      return (
                        <Button
                          key={`${slot.startTime}-${slot.spaceId ?? "any"}`}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          onClick={() => setSelectedSlot(slot)}
                          className="gap-1 font-mono text-xs tabular-nums"
                        >
                          <Clock className="size-3" />
                          {toPersianDigits(slot.startTime)}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <Field>
              <FieldLabel htmlFor="book-notes">توضیحات برای کلینیک (اختیاری)</FieldLabel>
              <Textarea
                id="book-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="اگر نکته‌ای برای پذیرش دارید بنویسید..."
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
            onClick={handleBook}
            disabled={isPending || !selectedSlot}
          >
            <CalendarPlus className="size-4" />
            {isPending ? "در حال ثبت..." : "ثبت نهایی نوبت"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
