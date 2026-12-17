"use client";

import * as React from "react";
import { ClinicSpaceType, StaffScheduleStatus } from "@prisma/client";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  DoorOpen,
  Hospital,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toGregorian, toJalali } from "@/lib/localization/jalali";
import * as persianHolidaysLib from "@/lib/localization/persian-holidays";
import "@/lib/localization/persian-holidays-data";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { cn } from "@/lib/core/utils";

export interface OverviewWorkingDay {
  isClinicHoliday: boolean;
  holidayNote: string | null;
  shifts: Array<{ startTime: string; endTime: string }>;
}

export interface OverviewStaffOption {
  id: string;
  fullName: string;
  jobTitle: string;
}

export interface OverviewScheduleEntry {
  id: string;
  clinicUserId: string;
  staffName: string;
  jobTitle: string;
  jalaliDate: string;
  startTime: string;
  endTime: string;
  status: StaffScheduleStatus;
  blocksClinicBook: boolean;
  spaceName: string | null;
  spaceType: ClinicSpaceType | null;
}

interface ScheduleOverviewClientProps {
  clinicName: string;
  staffOptions: OverviewStaffOption[];
  schedules: OverviewScheduleEntry[];
  workingDaysByJalali: Record<string, OverviewWorkingDay>;
}

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
function toFa(val: number | string): string {
  return String(val).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const WEEKDAYS = [
  { index: 0, label: "شنبه" },
  { index: 1, label: "یکشنبه" },
  { index: 2, label: "دوشنبه" },
  { index: 3, label: "سه‌شنبه" },
  { index: 4, label: "چهارشنبه" },
  { index: 5, label: "پنج‌شنبه" },
  { index: 6, label: "جمعه" },
];

const STATUS_META: Record<
  StaffScheduleStatus,
  {
    label: string;
    badgeVariant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  IN_CLINIC: { label: "مطب", badgeVariant: "default" },
  ON_CALL: { label: "آنکال", badgeVariant: "secondary" },
  RESIDENT: { label: "مقیم", badgeVariant: "destructive" },
  HOSPITAL_SHIFT: { label: "بیمارستان", badgeVariant: "destructive" },
  DAY_OFF: { label: "مرخصی", badgeVariant: "outline" },
};

function getJalaliMonthDaysCount(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  const g30 = toGregorian(jy, 12, 30);
  const j30 = toJalali(g30);
  return j30.jy === jy && j30.jm === 12 && j30.jd === 30 ? 30 : 29;
}

function getHolidayTitleForDate(gDate: Date): string | null {
  const hLib = persianHolidaysLib as {
    getHolidaysInRange?: (
      start: Date,
      end: Date
    ) => Array<{ date: Date; title?: string; isHoliday?: boolean }>;
  };
  if (typeof hLib.getHolidaysInRange === "function") {
    const startOfDay = new Date(
      gDate.getFullYear(),
      gDate.getMonth(),
      gDate.getDate(),
      0,
      0,
      0
    );
    const endOfDay = new Date(
      gDate.getFullYear(),
      gDate.getMonth(),
      gDate.getDate(),
      23,
      59,
      59
    );
    const list = hLib.getHolidaysInRange(startOfDay, endOfDay);
    const found = list.find((item) => item.isHoliday !== false);
    if (found) return found.title || "تعطیل رسمی";
  }
  return null;
}

function formatJalaliKey(jy: number, jm: number, jd: number): string {
  return `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
}

export function ScheduleOverviewClient({
  clinicName,
  staffOptions,
  schedules,
  workingDaysByJalali,
}: ScheduleOverviewClientProps) {
  const initialYm = React.useMemo(() => {
    const cur = toJalali(new Date());
    return { year: cur.jy, month: cur.jm };
  }, []);

  const [selectedYear, setSelectedYear] = React.useState(initialYm.year);
  const [selectedMonth, setSelectedMonth] = React.useState(initialYm.month);
  const [staffFilter, setStaffFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");

  const monthPrefix = `${selectedYear}/${String(selectedMonth).padStart(2, "0")}/`;

  const filteredSchedules = React.useMemo(() => {
    return schedules.filter((sch) => {
      if (!normalizePersianDigits(sch.jalaliDate).startsWith(monthPrefix)) {
        return false;
      }
      if (staffFilter !== "ALL" && sch.clinicUserId !== staffFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && sch.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [schedules, monthPrefix, staffFilter, statusFilter]);

  const calendarCells = React.useMemo(() => {
    const daysCount = getJalaliMonthDaysCount(selectedYear, selectedMonth);
    const firstGDate = toGregorian(selectedYear, selectedMonth, 1);
    const firstWeekday = (firstGDate.getDay() + 1) % 7;

    const cells: Array<{
      key: string | null;
      day: number | null;
      weekday: number | null;
      holidayTitle: string | null;
      clinicDay: OverviewWorkingDay | undefined;
      entries: OverviewScheduleEntry[];
    }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({
        key: null,
        day: null,
        weekday: null,
        holidayTitle: null,
        clinicDay: undefined,
        entries: [],
      });
    }

    for (let d = 1; d <= daysCount; d++) {
      const key = formatJalaliKey(selectedYear, selectedMonth, d);
      const gDate = toGregorian(selectedYear, selectedMonth, d);
      const weekday = (gDate.getDay() + 1) % 7;
      const holidayTitle = getHolidayTitleForDate(gDate);
      const clinicDay = workingDaysByJalali[key];
      const dayEntries = filteredSchedules.filter(
        (e) => normalizePersianDigits(e.jalaliDate) === key
      );

      cells.push({
        key,
        day: d,
        weekday,
        holidayTitle,
        clinicDay,
        entries: dayEntries,
      });
    }

    return cells;
  }, [selectedYear, selectedMonth, workingDaysByJalali, filteredSchedules]);

  function handlePrevMonth() {
    if (selectedMonth > 1) {
      setSelectedMonth((m) => m - 1);
    } else {
      setSelectedYear((y) => y - 1);
      setSelectedMonth(12);
    }
  }

  function handleNextMonth() {
    if (selectedMonth < 12) {
      setSelectedMonth((m) => m + 1);
    } else {
      setSelectedYear((y) => y + 1);
      setSelectedMonth(1);
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-0" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            نمای کلی حضور پرسنل و ساعات کاری
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            مشاهده یکپارچه ساعات کاری کلینیک، تعطیلات رسمی/کلینیک و برنامه حضور تمام پرسنل ({clinicName})
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Select
            value={staffFilter}
            onValueChange={(v) => setStaffFilter(v || "ALL")}
          >
            <SelectTrigger className="w-full bg-background sm:w-48">
              <SelectValue>
                {staffFilter === "ALL"
                  ? "همه پرسنل"
                  : staffOptions.find((s) => s.id === staffFilter)?.fullName ||
                    "همه پرسنل"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">همه پرسنل</SelectItem>
              {staffOptions.map((st) => (
                <SelectItem key={st.id} value={st.id}>
                  {st.fullName} ({st.jobTitle})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v || "ALL")}
          >
            <SelectTrigger className="w-full bg-background sm:w-40">
              <SelectValue>
                {statusFilter === "ALL"
                  ? "همه وضعیت‌ها"
                  : STATUS_META[statusFilter as StaffScheduleStatus]?.label ||
                    "همه وضعیت‌ها"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">همه وضعیت‌ها</SelectItem>
              {(Object.keys(STATUS_META) as StaffScheduleStatus[]).map((st) => (
                <SelectItem key={st} value={st}>
                  {STATUS_META[st].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={handlePrevMonth}
              title="ماه قبل"
            >
              <ChevronRight className="size-4" />
            </Button>

            <div className="flex items-center gap-2">
              <Select
                value={String(selectedMonth)}
                onValueChange={(v) => setSelectedMonth(Number(v ?? 1))}
              >
                <SelectTrigger className="w-32 bg-background">
                  <SelectValue>{JALALI_MONTHS[selectedMonth - 1]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {JALALI_MONTHS.map((mName, idx) => (
                    <SelectItem key={mName} value={String(idx + 1)}>
                      {mName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={String(selectedYear)}
                onValueChange={(v) =>
                  setSelectedYear(Number(v ?? initialYm.year))
                }
              >
                <SelectTrigger className="w-24 bg-background">
                  <SelectValue>{toFa(selectedYear)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {[
                    initialYm.year - 1,
                    initialYm.year,
                    initialYm.year + 1,
                    initialYm.year + 2,
                  ].map((yr) => (
                    <SelectItem key={yr} value={String(yr)}>
                      {toFa(yr)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={handleNextMonth}
              title="ماه بعد"
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5 text-primary" />
              مجموع شیفت‌های ماه:{" "}
              <strong className="text-foreground">
                {toFa(filteredSchedules.length)}
              </strong>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setSelectedYear(initialYm.year);
                setSelectedMonth(initialYm.month);
              }}
            >
              ماه جاری
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-3 sm:p-4">
          <div className="mb-2 hidden grid-cols-7 gap-2 text-center text-xs font-bold text-muted-foreground md:grid">
            {WEEKDAYS.map((w) => (
              <div
                key={w.index}
                className={cn(
                  "rounded-lg bg-muted/50 py-2",
                  w.index === 6 && "text-destructive"
                )}
              >
                {w.label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-7">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.key) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="hidden min-h-36 rounded-xl border border-dashed bg-muted/10 md:block"
                  />
                );
              }

              const isFriday = cell.weekday === 6;
              const isClinicClosed =
                !cell.clinicDay ||
                cell.clinicDay.isClinicHoliday ||
                cell.clinicDay.shifts.length === 0;
              const dayLabel =
                WEEKDAYS.find((w) => w.index === cell.weekday)?.label || "";

              return (
                <div
                  key={cell.key}
                  className={cn(
                    "flex min-h-36 flex-col gap-1.5 rounded-xl border bg-background p-2.5",
                    isClinicClosed
                      ? "border-destructive/30 bg-destructive/5"
                      : "border-border/80"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex size-6 items-center justify-center rounded-full text-xs font-bold",
                          isFriday || cell.holidayTitle || isClinicClosed
                            ? "bg-destructive/15 text-destructive"
                            : "bg-primary/10 text-primary"
                        )}
                      >
                        {toFa(cell.day)}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground md:hidden">
                        {dayLabel}
                      </span>
                    </div>
                  </div>

                  {cell.holidayTitle && (
                    <div className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                      {cell.holidayTitle}
                    </div>
                  )}

                  {!cell.clinicDay ? (
                    <div className="rounded-md bg-muted px-1.5 py-1 text-[10px] text-muted-foreground">
                      ساعت کاری کلینیک ثبت نشده
                    </div>
                  ) : cell.clinicDay.isClinicHoliday ? (
                    <div className="rounded-md bg-destructive/10 px-1.5 py-1 text-[10px] font-medium text-destructive">
                      تعطیل کلینیک
                      {cell.clinicDay.holidayNote
                        ? ` (${cell.clinicDay.holidayNote})`
                        : ""}
                    </div>
                  ) : cell.clinicDay.shifts.length > 0 ? (
                    <div className="space-y-0.5 rounded-md bg-emerald-500/10 px-1.5 py-1 text-[10px] text-emerald-800 dark:text-emerald-300">
                      <div className="flex items-center gap-1 font-semibold">
                        <Clock className="size-2.5" />
                        کلینیک:
                      </div>
                      {cell.clinicDay.shifts.map((sh, sIdx) => (
                        <div key={sIdx} dir="ltr" className="font-mono">
                          {toFa(sh.startTime)} - {toFa(sh.endTime)}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* لیست حضور کل پرسنل در این روز */}
                  <div className="space-y-1">
                    {cell.entries.map((entry) => {
                      const meta = STATUS_META[entry.status];
                      return (
                        <div
                          key={entry.id}
                          className="space-y-0.5 rounded-lg border bg-muted/35 p-1.5 text-[10px]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-bold text-foreground">
                              {entry.staffName}
                            </span>
                            <Badge
                              variant={meta.badgeVariant}
                              className="h-4 shrink-0 px-1 text-[9px]"
                            >
                              {meta.label}
                            </Badge>
                          </div>
                          <div
                            dir="ltr"
                            className="font-mono text-[10px] text-muted-foreground"
                          >
                            {toFa(entry.startTime)} - {toFa(entry.endTime)}
                          </div>
                          {entry.spaceName && (
                            <div className="flex items-center gap-1 truncate text-[9px] text-muted-foreground">
                              {entry.spaceType === ClinicSpaceType.HOSPITAL ? (
                                <Hospital className="size-2.5 shrink-0 text-emerald-600" />
                              ) : (
                                <DoorOpen className="size-2.5 shrink-0 text-primary" />
                              )}
                              <span className="truncate">{entry.spaceName}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
