import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { toJalali } from "@/lib/localization/jalali";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  ScheduleOverviewClient,
  type OverviewStaffOption,
  type OverviewScheduleEntry,
  type OverviewWorkingDay,
} from "@/components/clinic-dashboard/appointments/schedule-overview-client";

export const metadata = {
  title: "نمای کلی حضور پرسنل و ساعات کاری | پنل کلینیک",
};

function gregorianUtcToJalaliKey(date: Date): string {
  const localRef = new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
  const j = toJalali(localRef);
  return normalizePersianDigits(
    `${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`
  );
}

export default async function ScheduleOverviewPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const canAccess =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "appointments.settings") ||
    hasPermission(ctx.clinicUser, "management.settings") ||
    hasPermission(ctx.clinicUser, "appointments.view");

  if (!canAccess) {
    redirect("/clinic-dashboard");
  }

  const [workingDaysRows, staffRows, schedulesRows] = await Promise.all([
    prisma.clinicWorkingDay.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: { date: "asc" },
      select: {
        date: true,
        isClinicHoliday: true,
        holidayNote: true,
        shifts: true,
      },
    }),
    prisma.clinicUser.findMany({
      where: {
        clinicId: ctx.clinicId,
        deletedAt: null,
        isActive: true,
      },
      orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }],
      include: {
        user: { select: { fullName: true, phone: true } },
      },
    }),
    prisma.clinicStaffSchedule.findMany({
      where: {
        clinicId: ctx.clinicId,
        isActive: true,
        specificDate: { not: null },
      },
      orderBy: [{ specificDate: "asc" }, { startTime: "asc" }],
      include: {
        clinicUser: {
          include: {
            user: { select: { fullName: true, phone: true } },
          },
        },
        space: {
          select: { name: true, spaceType: true },
        },
      },
    }),
  ]);

  const workingDaysByJalali: Record<string, OverviewWorkingDay> = {};
  for (const wd of workingDaysRows) {
    const key = gregorianUtcToJalaliKey(wd.date);
    const rawShifts = Array.isArray(wd.shifts) ? wd.shifts : [];
    const shifts = rawShifts
      .map((s) => {
        if (!s || typeof s !== "object") return null;
        const obj = s as { startTime?: unknown; endTime?: unknown };
        if (
          typeof obj.startTime === "string" &&
          typeof obj.endTime === "string"
        ) {
          return { startTime: obj.startTime, endTime: obj.endTime };
        }
        return null;
      })
      .filter((x): x is { startTime: string; endTime: string } => Boolean(x));

    workingDaysByJalali[key] = {
      isClinicHoliday: wd.isClinicHoliday,
      holidayNote: wd.holidayNote,
      shifts,
    };
  }

  const staffOptions: OverviewStaffOption[] = staffRows.map((st) => ({
    id: st.id,
    fullName: st.user.fullName || st.user.phone,
    jobTitle: st.jobTitle,
  }));

  const schedules: OverviewScheduleEntry[] = schedulesRows.map((sch) => ({
    id: sch.id,
    clinicUserId: sch.clinicUserId,
    staffName:
      sch.clinicUser.user.fullName ||
      sch.clinicUser.user.phone ||
      sch.clinicUser.jobTitle,
    jobTitle: sch.clinicUser.jobTitle,
    jalaliDate: gregorianUtcToJalaliKey(sch.specificDate as Date),
    startTime: sch.startTime,
    endTime: sch.endTime,
    status: sch.status,
    blocksClinicBook: sch.blocksClinicBook,
    spaceName: sch.space?.name ?? null,
    spaceType: sch.space?.spaceType ?? null,
  }));

  return (
    <ScheduleOverviewClient
      clinicName={ctx.clinic.name}
      staffOptions={staffOptions}
      schedules={schedules}
      workingDaysByJalali={workingDaysByJalali}
    />
  );
}
