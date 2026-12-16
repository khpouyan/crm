import Link from "next/link";
import { CalendarClock, Clock, MapPin, Stethoscope } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";

interface NextAppointmentItem {
  id: string;
  clinicId: string;
  clinicName: string;
  serviceTitle: string;
  subServiceTitle?: string | null;
  therapistName?: string | null;
  date: Date;
  startTime: string;
  status: string;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "در انتظار تایید",
  CONFIRMED: "تایید شده",
  IN_PROGRESS: "در حال انجام",
};

export function NextAppointmentCard({
  appointment,
}: {
  appointment: NextAppointmentItem | null;
}) {
  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <CalendarClock className="size-4 text-primary" />
          نوبت بعدی شما
        </CardTitle>
        {appointment && (
          <Badge variant="secondary">
            {STATUS_LABELS[appointment.status] ?? "ثبت‌شده"}
          </Badge>
        )}
      </CardHeader>

      <CardContent>
        {!appointment ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-8 text-center">
            <CalendarClock className="size-8 text-muted-foreground/60" />
            <p className="text-sm font-medium text-muted-foreground">
              نوبت آینده‌ای برای شما ثبت نشده است
            </p>
            <Link
              href="/dashboard/clinics"
              className="mt-1 inline-flex h-8 items-center justify-center rounded-lg border border-input bg-background px-3 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              مشاهده کلینیک‌ها و رزرو نوبت
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-muted/50 p-3.5">
              <p className="text-sm font-bold">
                {appointment.serviceTitle}
                {appointment.subServiceTitle
                  ? ` — ${appointment.subServiceTitle}`
                  : ""}
              </p>
              <div className="mt-2.5 space-y-1.5 text-xs text-muted-foreground">
                <p className="flex items-center gap-2">
                  <MapPin className="size-3.5 shrink-0" />
                  {appointment.clinicName}
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="size-3.5 shrink-0" />
                  {formatJalali(appointment.date, { weekday: true })} — ساعت{" "}
                  {toPersianDigits(appointment.startTime)}
                </p>
                {appointment.therapistName && (
                  <p className="flex items-center gap-2">
                    <Stethoscope className="size-3.5 shrink-0" />
                    {appointment.therapistName}
                  </p>
                )}
              </div>
            </div>

            <Link
              href={`/dashboard/clinics/${appointment.clinicId}?tab=appointments`}
              className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-input bg-background px-3 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              مدیریت یا درخواست جابه‌جایی نوبت
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
