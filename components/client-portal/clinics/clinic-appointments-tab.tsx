"use client";

import { useState } from "react";
import {
  CalendarClock,
  CalendarPlus,
  Clock,
  RefreshCw,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";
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
  latestReschedule: {
    requestedDateIso: string;
    requestedStartTime: string;
    status: string;
    clinicResponse: string | null;
  } | null;
}

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  PENDING: { label: "در انتظار تایید", variant: "secondary" },
  CONFIRMED: { label: "تایید شده", variant: "default" },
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
  allowRescheduleRequest = true,
}: {
  clinicId: string;
  clinicName: string;
  appointments: ClinicAppointmentItem[];
  bookableServices: BookableServiceOption[];
  bookableTherapists: BookableTherapistOption[];
  allowRescheduleRequest?: boolean;
}) {
  const [bookOpen, setBookOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<RescheduleTargetAppointment | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">نوبت‌های شما در {clinicName}</p>
          <p className="text-xs text-muted-foreground">
            {allowRescheduleRequest
              ? "نوبت جدید رزرو کنید یا برای نوبت‌های آینده درخواست جابه‌جایی ثبت کنید."
              : "نوبت‌های ثبت‌شده خود را مشاهده کنید یا نوبت جدید رزرو نمایید."}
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
            const canReschedule =
              allowRescheduleRequest &&
              (appt.status === "PENDING" || appt.status === "CONFIRMED") &&
              appt.latestReschedule?.status !== "PENDING";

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

                    {canReschedule && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full shrink-0 gap-1.5 sm:w-auto"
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
                        درخواست جابه‌جایی
                      </Button>
                    )}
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
    </div>
  );
}
