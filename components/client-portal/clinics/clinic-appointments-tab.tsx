"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  RefreshCw,
  Stethoscope,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogTrigger,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { toastManager } from "@/components/ui/toast";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";
import {
  confirmClientAppointmentAction,
  requestCancelClientAppointmentAction,
} from "@/app/dashboard/(portal)/clinics/[clinicId]/actions";
import {
  BookAppointmentDialog,
  type BookableServiceOption,
  type BookableTherapistOption,
} from "./book-appointment-dialog";
import {
  RescheduleAppointmentDialog,
  type RescheduleTargetAppointment,
} from "./reschedule-appointment-dialog";

export interface ClinicAppointmentItem {
  id: string;
  serviceId: string;
  subServiceId: string | null;
  therapistId: string | null;
  serviceTitle: string;
  subServiceTitle: string | null;
  therapistName: string | null;
  dateIso: string;
  startTime: string;
  endTime: string;
  status: string;
  clientConfirmedAtIso: string | null;
  clientCancelRequestedAtIso: string | null;
  clientCancelReason: string | null;
  latestReschedule: {
    requestedDateIso: string;
    requestedStartTime: string;
    status: string;
    clinicResponse: string | null;
  } | null;
}

const QUICK_CANCEL_REASONS = [
  "تداخل کاری",
  "مشکل حمل‌ونقل",
  "تغییر برنامه شخصی",
  "نیاز به مشورت با پزشک",
];

const STATUS_MAP: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  PENDING: { label: "در انتظار تایید", variant: "secondary" },
  CONFIRMED: { label: "قطعی شده", variant: "default" },
  IN_PROGRESS: { label: "در حال انجام", variant: "default" },
  COMPLETED: { label: "انجام شده", variant: "outline" },
  CANCELED: { label: "لغو شده", variant: "destructive" },
  NO_SHOW: { label: "عدم حضور", variant: "destructive" },
};

const RESCHEDULE_STATUS_LABELS: Record<string, string> = {
  PENDING: "درخواست جابه‌جایی در انتظار بررسی",
  APPROVED: "جابه‌جایی تایید شد",
  REJECTED: "درخواست جابه‌جایی رد شد",
};

export function ClinicAppointmentsTab({
  clinicId,
  clinicName,
  appointments,
  bookableServices,
  bookableTherapists,
  initialCancelApptId,
  allowRescheduleRequest = true,
  allowClientConfirm = true,
  allowClientCancelRequest = true,
}: {
  clinicId: string;
  clinicName: string;
  appointments: ClinicAppointmentItem[];
  bookableServices: BookableServiceOption[];
  bookableTherapists: BookableTherapistOption[];
  initialCancelApptId?: string | null;
  allowRescheduleRequest?: boolean;
  allowClientConfirm?: boolean;
  allowClientCancelRequest?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [bookOpen, setBookOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<RescheduleTargetAppointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ClinicAppointmentItem | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (!initialCancelApptId) return;
    const found = appointments.find((a) => a.id === initialCancelApptId);
    if (
      found &&
      (found.status === "PENDING" || found.status === "CONFIRMED") &&
      !found.clientCancelRequestedAtIso
    ) {
      setCancelTarget(found);
      setCancelReason("");
    }
  }, [initialCancelApptId, appointments]);

  function handleConfirmAttendance(appointmentId: string) {
    startTransition(async () => {
      const res = await confirmClientAppointmentAction({
        clinicId,
        appointmentId,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در قطعی کردن نوبت",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "نوبت شما قطعی شد",
        description: "حضور قطعی شما برای کلینیک ثبت شد.",
      });
      router.refresh();
    });
  }

  function handleSubmitCancelRequest() {
    if (!cancelTarget) return;
    startTransition(async () => {
      const res = await requestCancelClientAppointmentAction({
        clinicId,
        appointmentId: cancelTarget.id,
        reason: cancelReason,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "ثبت درخواست لغو ناموفق بود",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "درخواست لغو ثبت شد",
        description: "درخواست لغو نوبت شما برای پذیرش کلینیک ارسال شد.",
      });
      setCancelTarget(null);
      setCancelReason("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">نوبت‌های شما در {clinicName}</p>
          <p className="text-xs text-muted-foreground">
            نوبت‌های خود را مدیریت کنید، حضور خود را قطعی کنید یا نوبت جدید رزرو نمایید.
          </p>
        </div>

        {bookableServices.length > 0 && (
          <Button
            type="button"
            onClick={() => setBookOpen(true)}
            className="w-full gap-1.5 sm:w-auto"
          >
            <CalendarPlus className="size-4" />
            رزرو نوبت جدید
          </Button>
        )}
      </div>

      {appointments.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <CalendarClock className="size-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              هنوز نوبتی در این کلینیک برای شما ثبت نشده است.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {appointments.map((appt) => {
            const st = STATUS_MAP[appt.status] ?? {
              label: appt.status,
              variant: "secondary" as const,
            };
            const isUpcomingStatus =
              appt.status === "PENDING" || appt.status === "CONFIRMED";
            const canReschedule =
              allowRescheduleRequest &&
              isUpcomingStatus &&
              appt.latestReschedule?.status !== "PENDING";
            const canConfirm =
              allowClientConfirm &&
              isUpcomingStatus &&
              (appt.status !== "CONFIRMED" || !appt.clientConfirmedAtIso) &&
              !appt.clientCancelRequestedAtIso;
            const canCancel =
              allowClientCancelRequest &&
              isUpcomingStatus &&
              !appt.clientCancelRequestedAtIso;

            return (
              <Card key={appt.id} className="border-border/80 shadow-none">
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold">
                          {appt.serviceTitle}
                          {appt.subServiceTitle
                            ? ` — ${appt.subServiceTitle}`
                            : ""}
                        </p>
                        <Badge variant={st.variant}>{st.label}</Badge>
                        {appt.clientConfirmedAtIso && isUpcomingStatus && (
                          <Badge
                            variant="secondary"
                            className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="size-3" />
                            حضور تایید شده
                          </Badge>
                        )}
                        {appt.clientCancelRequestedAtIso && isUpcomingStatus && (
                          <Badge variant="destructive" className="gap-1">
                            <XCircle className="size-3" />
                            درخواست لغو ثبت شد
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {formatJalali(new Date(appt.dateIso), { weekday: true })} —{" "}
                          {toPersianDigits(appt.startTime)} تا{" "}
                          {toPersianDigits(appt.endTime)}
                        </span>
                        {appt.therapistName && (
                          <span className="flex items-center gap-1">
                            <Stethoscope className="size-3.5" />
                            {appt.therapistName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canConfirm && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isPending}
                          className="gap-1.5"
                          onClick={() => handleConfirmAttendance(appt.id)}
                        >
                          <CheckCircle2 className="size-3.5" />
                          حتماً میام
                        </Button>
                      )}

                      {canReschedule && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          className="gap-1.5"
                          onClick={() =>
                            setRescheduleTarget({
                              id: appt.id,
                              serviceId: appt.serviceId,
                              subServiceId: appt.subServiceId,
                              therapistId: appt.therapistId,
                              serviceTitle: appt.serviceTitle,
                            })
                          }
                        >
                          <RefreshCw className="size-3.5" />
                          جابه‌جایی
                        </Button>
                      )}

                      {canCancel && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            setCancelTarget(appt);
                            setCancelReason("");
                          }}
                        >
                          <XCircle className="size-3.5" />
                          درخواست لغو
                        </Button>
                      )}
                    </div>
                  </div>

                  {appt.latestReschedule && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
                      <p className="font-semibold text-primary">
                        {RESCHEDULE_STATUS_LABELS[appt.latestReschedule.status] ??
                          "وضعیت جابه‌جایی"}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        زمان پیشنهادی:{" "}
                        {formatJalali(
                          new Date(appt.latestReschedule.requestedDateIso)
                        )}{" "}
                        ساعت{" "}
                        {toPersianDigits(
                          appt.latestReschedule.requestedStartTime
                        )}
                      </p>
                      {appt.latestReschedule.clinicResponse && (
                        <p className="mt-1 text-foreground">
                          پاسخ کلینیک: {appt.latestReschedule.clinicResponse}
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <BookAppointmentDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        clinicId={clinicId}
        clinicName={clinicName}
        services={bookableServices}
        therapists={bookableTherapists}
      />

      <RescheduleAppointmentDialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => {
          if (!open) setRescheduleTarget(null);
        }}
        clinicId={clinicId}
        appointment={rescheduleTarget}
      />

      <ResponsiveDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && !isPending) setCancelTarget(null);
        }}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>درخواست لغو نوبت</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              درخواست لغو برای نوبت «{cancelTarget?.serviceTitle}» برای پذیرش ارسال می‌شود.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
            <FieldGroup className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CANCEL_REASONS.map((chip) => {
                  const active = cancelReason === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCancelReason(active ? "" : chip)}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "border-primary bg-primary/15 font-semibold text-primary"
                          : "border-border bg-muted/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>

              <Field>
                <FieldLabel htmlFor="cancel-appt-reason">
                  علت لغو (اختیاری)
                </FieldLabel>
                <Textarea
                  id="cancel-appt-reason"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="توضیح تکمیلی اختیاری برای پذیرش کلینیک..."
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
                onClick={() => setCancelTarget(null)}
                disabled={isPending}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>

            <Button
              type="button"
              variant="destructive"
              className="w-full gap-1.5 sm:w-auto"
              onClick={handleSubmitCancelRequest}
              disabled={isPending}
            >
              <XCircle className="size-4" />
              {isPending ? "در حال ارسال..." : "ثبت درخواست لغو"}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
