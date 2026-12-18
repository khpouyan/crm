import { notFound } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { toJalali } from "@/lib/localization/jalali";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  OnlineBookingClient,
  type PublicBookingClinic,
  type PublicBookingService,
  type PublicBookingStaff,
  type PublicBookingSettings,
  type PublicWorkingDayInfo,
} from "@/components/public-booking/online-booking-client";
import type { StaffDepositRuleItem } from "@/app/clinic-dashboard/(dashboard)/settings/appointments/online-booking/actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const setting = await prisma.onlineBookingSetting.findUnique({
    where: { slug },
    include: { clinic: { select: { name: true } } },
  });

  if (!setting) {
    return { title: "نوبت‌دهی آنلاین" };
  }

  return {
    title: `رزرو نوبت آنلاین | ${setting.clinic.name}`,
    description: `رزرو اینترنتی نوبت در ${setting.clinic.name}`,
  };
}

function getTehranTodayJalali(): { jy: number; jm: number; jd: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const gy = Number(parts.find((p) => p.type === "year")?.value || "2026");
  const gm = Number(parts.find((p) => p.type === "month")?.value || "01");
  const gd = Number(parts.find((p) => p.type === "day")?.value || "01");

  return toJalali(new Date(gy, gm - 1, gd, 12, 0, 0));
}

function utcDateToJalaliKey(dt: Date): string {
  const localRef = new Date(
    dt.getUTCFullYear(),
    dt.getUTCMonth(),
    dt.getUTCDate(),
    12,
    0,
    0
  );
  const j = toJalali(localRef);
  return normalizePersianDigits(
    `${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`
  );
}

export default async function PublicOnlineBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const setting = await prisma.onlineBookingSetting.findUnique({
    where: { slug },
    include: {
      clinic: {
        select: {
          id: true,
          name: true,
          logoUrl: true,
          province: true,
          city: true,
          address: true,
          landlinePhone: true,
          secondaryPhone: true,
          website: true,
          instagram: true,
          fileCompletenessConfig: true,
        },
      },
    },
  });

  if (!setting || !setting.isEnabled) {
    notFound();
  }

  const now = new Date();
  const sixMonthsLater = new Date(now.getTime() + 190 * 24 * 60 * 60 * 1000);

  const [hasSmartMultiBookingModule, servicesRows, staffRows, workingDaysRows] =
    await Promise.all([
      hasClinicModuleAccess(setting.clinicId, "smart_multi_booking"),
      prisma.service.findMany({
        where: { clinicId: setting.clinicId },
        orderBy: { title: "asc" },
        select: {
          id: true,
          title: true,
          durationMinutes: true,
          subServices: {
            orderBy: { title: "asc" },
            select: {
              id: true,
              title: true,
              price: true,
              durationMinutes: true,
            },
          },
        },
      }),
      prisma.clinicUser.findMany({
        where: {
          clinicId: setting.clinicId,
          deletedAt: null,
          isActive: true,
        },
        orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }],
        include: {
          user: { select: { fullName: true } },
          assignedServices: { select: { id: true } },
        },
      }),
      prisma.clinicWorkingDay.findMany({
        where: {
          clinicId: setting.clinicId,
          date: {
            gte: new Date(now.getTime() - 24 * 60 * 60 * 1000),
            lte: sixMonthsLater,
          },
        },
        select: {
          date: true,
          isClinicHoliday: true,
          holidayNote: true,
          shifts: true,
        },
      }),
    ]);

  const workingDaysByJalali: Record<string, PublicWorkingDayInfo> = {};
  for (const wd of workingDaysRows) {
    const key = utcDateToJalaliKey(wd.date);
    const rawShifts = Array.isArray(wd.shifts)
      ? (wd.shifts as Array<{ startTime?: string; endTime?: string }>)
      : [];

    const validShifts = rawShifts.filter(
      (s) => typeof s?.startTime === "string" && typeof s?.endTime === "string"
    );

    const hasMorning = validShifts.some(
      (s) => Number(s.startTime!.split(":")[0]) < 13
    );
    const hasAfternoon = validShifts.some(
      (s) => Number(s.endTime!.split(":")[0]) >= 13
    );
    // شیفت شب منحصراً در صورت فعال بودن گزینه ۲۴ ساعته بودن کلینیک نمایش داده می‌شود
    const hasNight = Boolean(setting.is24Hours);

    workingDaysByJalali[key] = {
      isClinicHoliday: wd.isClinicHoliday || validShifts.length === 0,
      holidayNote: wd.holidayNote,
      hasMorning,
      hasAfternoon,
      hasNight,
    };
  }

  const clinicConfig =
    setting.clinic.fileCompletenessConfig &&
    typeof setting.clinic.fileCompletenessConfig === "object"
      ? (setting.clinic.fileCompletenessConfig as Record<string, unknown>)
      : {};

  const skipSingleStaffStep =
    typeof clinicConfig.onlineBookingSkipSingleStaff === "boolean"
      ? clinicConfig.onlineBookingSkipSingleStaff
      : true;

  const clinic: PublicBookingClinic = {
    name: setting.clinic.name,
    logoUrl: setting.clinic.logoUrl,
    province: setting.clinic.province,
    city: setting.clinic.city,
    address: setting.clinic.address,
    landlinePhone: setting.clinic.landlinePhone,
    secondaryPhone: setting.clinic.secondaryPhone,
    website: setting.clinic.website,
    instagram: setting.clinic.instagram,
  };

  const bookingSettings: PublicBookingSettings = {
    slug: setting.slug,
    requireOtp: setting.requireOtp,
    allowMultiSubService: setting.allowMultiSubService,
    allowMultiService: Boolean(
      setting.allowMultiService && hasSmartMultiBookingModule
    ),
    skipSingleStaffStep,
    maxSecretaryRequestDates: setting.maxSecretaryRequestDates || 5,
    is24Hours: setting.is24Hours,
    genderFieldMode: setting.genderFieldMode as "HIDDEN" | "OPTIONAL" | "REQUIRED",
    birthDateFieldMode: setting.birthDateFieldMode as
      | "HIDDEN"
      | "OPTIONAL"
      | "REQUIRED",
    nationalIdFieldMode: setting.nationalIdFieldMode as
      | "HIDDEN"
      | "OPTIONAL"
      | "REQUIRED",
    paymentMode: setting.paymentMode as
      | "NONE"
      | "DEPOSIT_FIXED"
      | "DEPOSIT_PERCENT"
      | "FULL",
    depositAmount: setting.depositAmount,
    noShowPolicy: setting.noShowPolicy as "FORFEIT" | "WALLET_CREDIT" | "REFUND",
    staffDepositRules: Array.isArray(setting.staffDepositRules)
      ? (setting.staffDepositRules as unknown as StaffDepositRuleItem[])
      : [],
    welcomeMessage: setting.welcomeMessage,
  };

  const services: PublicBookingService[] = servicesRows.map((s) => ({
    id: s.id,
    title: s.title,
    durationMinutes: s.durationMinutes,
    subServices: s.subServices,
  }));

  const staff: PublicBookingStaff[] = staffRows.map((st) => ({
    id: st.id,
    fullName: st.user.fullName || st.jobTitle,
    jobTitle: st.jobTitle,
    specialty: st.specialty,
    avatarUrl: st.avatarUrl,
    hasAllServicesAccess: st.hasAllServicesAccess,
    assignedServiceIds: st.assignedServices.map((a) => a.id),
  }));

  return (
    <OnlineBookingClient
      clinic={clinic}
      settings={bookingSettings}
      services={services}
      staff={staff}
      workingDaysByJalali={workingDaysByJalali}
      todayJalali={getTehranTodayJalali()}
    />
  );
}
