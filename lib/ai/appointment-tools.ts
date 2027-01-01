// lib/ai/appointment-tools.ts
import {
  AppointmentBookingSource,
  AppointmentStatus,
  StaffScheduleStatus,
} from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { hasPermission, buildServiceScopeFilter } from "@/lib/permissions";
import { findBestMatches, normalizePersianText } from "@/lib/ai/fuzzy-match";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  evaluateAppointmentSlot,
  findAvailableSlotsForDate,
  normalizeTimeString,
  resolveCalendarDate,
} from "@/lib/domain/scheduling/availability";
import type {
  ClinicToolContext,
  ToolExecutionResult,
} from "@/lib/ai/clinic-tools";

export interface DraftAppointmentSlotOption {
  startTime: string;
  endTime: string;
  arrivalTime: string;
  blockEndTime: string;
  spaceId: string | null;
  spaceName: string | null;
  isConditionalOnCall: boolean;
}

export interface DraftCreateAppointmentPayload {
  appointmentId?: string; // در حالت ویرایش / جابه‌جایی نوبت موجود
  clientId: string;
  clientName: string;
  clientPhone?: string;
  serviceId: string;
  serviceTitle: string;
  subServiceId?: string | null;
  subServiceTitle?: string | null;
  therapistId?: string | null;
  therapistName?: string | null;
  spaceId?: string | null;
  spaceName?: string | null;
  dateIso: string; // YYYY-MM-DD (UTC midnight date)
  dateJalali: string; // YYYY/MM/DD
  startTime: string; // HH:mm
  arrivalTime?: string;
  endTime?: string;
  blockEndTime?: string;
  notes?: string;
  hasBlockingConflict: boolean;
  canOverrideManually: boolean;
  allowManualOverride: boolean;
  overrideReason?: string;
  conflictReasons: string[];
  warnings: string[];
  suggestedSlots: DraftAppointmentSlotOption[];
}

export interface DraftCancelAppointmentPayload {
  appointmentId: string;
  clientName: string;
  clientPhone?: string;
  serviceLabel: string;
  therapistName?: string | null;
  spaceName?: string | null;
  dateJalali: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  depositAmount: number;
  depositPolicy?: string | null;
  depositStatus?: string | null;
  cancellationReason: string;
}

const TEHRAN_OFFSET_MS = 3.5 * 60 * 60 * 1000;

const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  PENDING: "در انتظار تایید",
  CONFIRMED: "تایید شده",
  IN_PROGRESS: "در حال انجام",
  COMPLETED: "انجام شده",
  CANCELED: "لغو شده",
  NO_SHOW: "عدم حضور",
};

function getTehranDateWithOffset(dayOffset: number): Date {
  const tehranNow = new Date(Date.now() + TEHRAN_OFFSET_MS);
  return new Date(
    Date.UTC(
      tehranNow.getUTCFullYear(),
      tehranNow.getUTCMonth(),
      tehranNow.getUTCDate() + dayOffset,
      0,
      0,
      0,
      0
    )
  );
}

function toUtcDateIso(utcMidnight: Date): string {
  const y = utcMidnight.getUTCFullYear();
  const m = String(utcMidnight.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utcMidnight.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveRequestedDate(
  dateJalali?: unknown,
  dayOffset?: unknown
): { utcMidnight: Date; jalaliDisplay: string; dateIso: string } | null {
  const rawDate = typeof dateJalali === "string" ? dateJalali.trim() : "";
  if (rawDate) {
    const parsed = resolveCalendarDate(rawDate);
    if (!parsed) return null;
    return {
      utcMidnight: parsed.utcMidnight,
      jalaliDisplay: parsed.jalaliDisplay,
      dateIso: toUtcDateIso(parsed.utcMidnight),
    };
  }

  const numOffset =
    dayOffset !== undefined && dayOffset !== null ? Number(dayOffset) : 0;
  const clampedOffset = Number.isFinite(numOffset)
    ? Math.max(-30, Math.min(180, Math.trunc(numOffset)))
    : 0;
  const target = getTehranDateWithOffset(clampedOffset);
  const parsed = resolveCalendarDate(target);
  if (!parsed) return null;
  return {
    utcMidnight: parsed.utcMidnight,
    jalaliDisplay: parsed.jalaliDisplay,
    dateIso: toUtcDateIso(parsed.utcMidnight),
  };
}

function parseFlexibleTime(raw?: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const clean = normalizePersianDigits(String(raw)).trim();
  if (!clean) return null;

  const direct = normalizeTimeString(clean);
  if (direct) return direct;

  const hourOnly = clean.match(/^(\d{1,2})$/);
  if (hourOnly) {
    return normalizeTimeString(`${hourOnly[1]}:00`);
  }

  const dotOrSpace = clean.match(/^(\d{1,2})[\.\-\s]+(\d{1,2})$/);
  if (dotOrSpace) {
    return normalizeTimeString(`${dotOrSpace[1]}:${dotOrSpace[2]}`);
  }

  return null;
}

async function findClientsForAppointment(clinicId: string, query: string) {
  const clientSelect = {
    id: true,
    fullName: true,
    nickname: true,
    fileNumber: true,
    user: { select: { fullName: true, phone: true } },
  } as const;

  const uuidMatch = query.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  );
  if (uuidMatch) {
    const byId = await prisma.client.findFirst({
      where: { clinicId, id: uuidMatch[0] },
      select: clientSelect,
    });
    if (byId) return [{ item: byId, score: 1 }];
  }

  const normalized = normalizePersianText(query);
  const numericFileNo = /^\d+$/.test(normalized)
    ? Number(normalized)
    : undefined;

  const exactMatches = await prisma.client.findMany({
    where: {
      clinicId,
      OR: [
        { fullName: { contains: normalized, mode: "insensitive" } },
        { nickname: { contains: normalized, mode: "insensitive" } },
        { user: { fullName: { contains: normalized, mode: "insensitive" } } },
        { user: { phone: { contains: normalized } } },
        ...(numericFileNo ? [{ fileNumber: numericFileNo }] : []),
      ],
    },
    take: 5,
    select: clientSelect,
  });

  if (exactMatches.length > 0) {
    return exactMatches.map((c) => ({ item: c, score: 1 }));
  }

  const allClients = await prisma.client.findMany({
    where: { clinicId },
    orderBy: { updatedAt: "desc" },
    take: 1500,
    select: clientSelect,
  });

  return findBestMatches(
    query,
    allClients,
    (c) =>
      `${c.fullName || c.user.fullName || ""} ${c.nickname || ""} ${c.user.phone}`,
    0.58,
    5
  );
}

async function resolveServiceAndSubService(
  clinicId: string,
  clinicUser: ClinicToolContext["clinicUser"],
  query: string
) {
  const scopeFilter = buildServiceScopeFilter(clinicUser);
  const services = await prisma.service.findMany({
    where: { clinicId, ...scopeFilter },
    select: {
      id: true,
      title: true,
      subServices: {
        select: { id: true, title: true },
        orderBy: { title: "asc" },
      },
    },
    orderBy: { title: "asc" },
  });

  const parentMatch = findBestMatches(
    query,
    services,
    (s) => s.title,
    0.5,
    1
  )[0];

  const flatSubs = services.flatMap((s) =>
    s.subServices.map((ss) => ({
      serviceId: s.id,
      serviceTitle: s.title,
      subServiceId: ss.id,
      subServiceTitle: ss.title,
    }))
  );

  const subMatch = findBestMatches(
    query,
    flatSubs,
    (ss) => `${ss.serviceTitle} ${ss.subServiceTitle}`,
    0.52,
    1
  )[0];

  if (!parentMatch && !subMatch) return null;

  // اگر زیرسرویس امتیاز بالاتری داشت یا برابر بود و اسم دقیق زیرسرویس هم درون متن بود
  if (
    subMatch &&
    (!parentMatch ||
      subMatch.score > parentMatch.score + 0.05 ||
      (subMatch.score >= 0.72 &&
        normalizePersianText(query).includes(
          normalizePersianText(subMatch.item.subServiceTitle)
        )))
  ) {
    return {
      serviceId: subMatch.item.serviceId,
      serviceTitle: subMatch.item.serviceTitle,
      subServiceId: subMatch.item.subServiceId,
      subServiceTitle: subMatch.item.subServiceTitle,
    };
  }

  return {
    serviceId: parentMatch!.item.id,
    serviceTitle: parentMatch!.item.title,
    subServiceId: null as string | null,
    subServiceTitle: null as string | null,
  };
}

export async function executeSearchAppointments(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  if (!hasPermission(ctx.clinicUser, "appointments.view")) {
    return {
      data: { error: "شما مجوز مشاهده نوبت‌ها (appointments.view) را ندارید." },
    };
  }

  const clientQuery = args.clientQuery ? String(args.clientQuery).trim() : "";
  const therapistQuery = args.therapistQuery
    ? String(args.therapistQuery).trim()
    : "";
  const includeCanceled = Boolean(args.includeCanceled);
  const hasExplicitDate =
    Boolean(args.dateJalali && String(args.dateJalali).trim()) ||
    args.dayOffset !== undefined;

  let startUtc: Date;
  let endUtc: Date;
  let rangeLabel: string;

  if (hasExplicitDate) {
    const resolved = resolveRequestedDate(args.dateJalali, args.dayOffset);
    if (!resolved) {
      return { data: { error: "تاریخ واردشده برای جستجوی نوبت معتبر نیست." } };
    }
    const spanDays = Math.min(30, Math.max(1, Number(args.daysAhead || 1)));
    startUtc = resolved.utcMidnight;
    endUtc = new Date(
      resolved.utcMidnight.getTime() + spanDays * 24 * 60 * 60 * 1000 - 1
    );
    rangeLabel =
      spanDays > 1
        ? `${spanDays} روز از ${resolved.jalaliDisplay}`
        : resolved.jalaliDisplay;
  } else {
    // اگر فیلتر مراجع/درمانگر داشت و تاریخ نداد، از امروز تا ۱۴ روز آینده را بگرد
    const defaultSpan = clientQuery || therapistQuery ? 14 : 1;
    const spanDays = Math.min(
      60,
      Math.max(1, Number(args.daysAhead || defaultSpan))
    );
    const today = resolveRequestedDate(undefined, 0)!;
    startUtc = today.utcMidnight;
    endUtc = new Date(
      today.utcMidnight.getTime() + spanDays * 24 * 60 * 60 * 1000 - 1
    );
    rangeLabel =
      spanDays > 1
        ? `${spanDays} روز از ${today.jalaliDisplay}`
        : today.jalaliDisplay;
  }

  let matchedClientId: string | undefined;
  let matchedTherapistId: string | undefined;

  if (clientQuery) {
    const matches = await findClientsForAppointment(ctx.clinicId, clientQuery);
    if (matches.length === 0) {
      return {
        data: { error: `مراجعی نزدیک به «${clientQuery}» یافت نشد.` },
      };
    }
    matchedClientId = matches[0].item.id;
  }

  if (therapistQuery) {
    const therapists = await prisma.clinicUser.findMany({
      where: {
        clinicId: ctx.clinicId,
        deletedAt: null,
        isActive: true,
        canBeTherapist: true,
      },
      select: { id: true, jobTitle: true, user: { select: { fullName: true } } },
    });
    const tMatch = findBestMatches(
      therapistQuery,
      therapists,
      (t) => `${t.user.fullName || ""} ${t.jobTitle || ""}`,
      0.5,
      1
    )[0]?.item;
    if (!tMatch) {
      return {
        data: { error: `درمانگری نزدیک به «${therapistQuery}» یافت نشد.` },
      };
    }
    matchedTherapistId = tMatch.id;
  }

  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId: ctx.clinicId,
      date: { gte: startUtc, lte: endUtc },
      ...(includeCanceled ? {} : { status: { not: AppointmentStatus.CANCELED } }),
      ...(matchedClientId ? { clientId: matchedClientId } : {}),
      ...(matchedTherapistId ? { therapistId: matchedTherapistId } : {}),
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: 25,
    select: {
      id: true,
      date: true,
      startTime: true,
      endTime: true,
      status: true,
      notes: true,
      client: {
        select: {
          fullName: true,
          user: { select: { fullName: true, phone: true } },
        },
      },
      service: { select: { title: true } },
      subService: { select: { title: true } },
      therapist: { select: { user: { select: { fullName: true } } } },
      space: { select: { name: true } },
    },
  });

  return {
    data: {
      rangeLabel,
      count: appointments.length,
      appointments: appointments.map((a) => {
        const d = resolveCalendarDate(a.date);
        const rawPhone = a.client.user.phone;
        return {
          id: a.id,
          dateJalali: d?.jalaliDisplay || "",
          startTime: a.startTime,
          endTime: a.endTime,
          status: APPOINTMENT_STATUS_LABELS[a.status],
          clientName: a.client.fullName || a.client.user.fullName || "نامشخص",
          phone: rawPhone.startsWith("NO_PHONE_") ? undefined : rawPhone,
          service: a.subService
            ? `${a.service.title} - ${a.subService.title}`
            : a.service.title,
          therapist: a.therapist?.user.fullName || undefined,
          space: a.space?.name || undefined,
          notes: a.notes || undefined,
        };
      }),
    },
  };
}

export async function executeGetAvailableAppointmentSlots(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  if (
    !hasPermission(ctx.clinicUser, "appointments.view") &&
    !hasPermission(ctx.clinicUser, "appointments.create")
  ) {
    return {
      data: {
        error: "شما مجوز مشاهده زمان‌های خالی نوبت‌دهی را ندارید.",
      },
    };
  }

  const serviceQuery = String(args.serviceQuery || "").trim();
  if (!serviceQuery) {
    return {
      data: { error: "لطفاً نام خدمت را برای بررسی وقت‌های خالی مشخص کنید." },
    };
  }

  const resolvedDate = resolveRequestedDate(args.dateJalali, args.dayOffset);
  if (!resolvedDate) {
    return {
      data: { error: "تاریخ واردشده معتبر نیست (فرمت صحیح: YYYY/MM/DD)." },
    };
  }

  const resolvedService = await resolveServiceAndSubService(
    ctx.clinicId,
    ctx.clinicUser,
    serviceQuery
  );
  if (!resolvedService) {
    return {
      data: { error: `خدمتی نزدیک به «${serviceQuery}» در کاتالوگ مطب یافت نشد.` },
    };
  }

  const therapistQuery = args.therapistQuery
    ? String(args.therapistQuery).trim()
    : "";
  const spaceQuery = args.spaceQuery ? String(args.spaceQuery).trim() : "";

  const [therapists, spaces] = await Promise.all([
    prisma.clinicUser.findMany({
      where: {
        clinicId: ctx.clinicId,
        deletedAt: null,
        isActive: true,
        canBeTherapist: true,
      },
      select: {
        id: true,
        jobTitle: true,
        isOwner: true,
        hasAllServicesAccess: true,
        assignedServices: { select: { id: true } },
        user: { select: { fullName: true } },
      },
    }),
    prisma.clinicSpace.findMany({
      where: { clinicId: ctx.clinicId, isActive: true },
      select: { id: true, name: true },
    }),
  ]);

  const spaceNameMap = new Map(spaces.map((s) => [s.id, s.name]));

  let therapistId: string | null = null;
  let therapistName: string | null = null;
  if (therapistQuery) {
    const tMatch = findBestMatches(
      therapistQuery,
      therapists,
      (t) => `${t.user.fullName || ""} ${t.jobTitle || ""}`,
      0.5,
      1
    )[0]?.item;
    if (!tMatch) {
      return {
        data: { error: `درمانگری نزدیک به «${therapistQuery}» یافت نشد.` },
      };
    }
    therapistId = tMatch.id;
    therapistName = tMatch.user.fullName || tMatch.jobTitle || "درمانگر";
  }

  let spaceId: string | null = null;
  let spaceName: string | null = null;
  if (spaceQuery) {
    const spMatch = findBestMatches(
      spaceQuery,
      spaces,
      (s) => s.name,
      0.5,
      1
    )[0]?.item;
    if (!spMatch) {
      return {
        data: { error: `اتاق یا فضایی نزدیک به «${spaceQuery}» یافت نشد.` },
      };
    }
    spaceId = spMatch.id;
    spaceName = spMatch.name;
  }

  const slotResult = await findAvailableSlotsForDate({
    clinicId: ctx.clinicId,
    serviceId: resolvedService.serviceId,
    subServiceId: resolvedService.subServiceId,
    therapistId,
    spaceId,
    dateInput: resolvedDate.utcMidnight,
    includeConditionalOnCall: true,
  });

  const eligibleTherapists = therapists
    .filter(
      (t) =>
        t.isOwner ||
        t.hasAllServicesAccess ||
        t.assignedServices.some((s) => s.id === resolvedService.serviceId)
    )
    .map((t) => t.user.fullName || t.jobTitle || "درمانگر")
    .slice(0, 8);

  return {
    data: {
      dateJalali: resolvedDate.jalaliDisplay,
      service: resolvedService.subServiceTitle
        ? `${resolvedService.serviceTitle} - ${resolvedService.subServiceTitle}`
        : resolvedService.serviceTitle,
      therapist: therapistName,
      space: spaceName,
      availableCount: slotResult.slots.length,
      slots: slotResult.slots.slice(0, 20).map((s) => ({
        startTime: s.startTime,
        endTime: s.endTime,
        space: s.spaceId ? spaceNameMap.get(s.spaceId) || undefined : undefined,
        ...(s.isConditionalOnCall ? { onCall: true } : {}),
      })),
      ...(slotResult.blockingReasons.length > 0
        ? { blockingReasons: slotResult.blockingReasons.slice(0, 4) }
        : {}),
      ...(!therapistId && eligibleTherapists.length > 0
        ? { eligibleTherapists }
        : {}),
    },
  };
}

export async function executePrepareCreateAppointment(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  const existingAppointmentId = args.appointmentId
    ? String(args.appointmentId).trim()
    : undefined;
  const isEdit = Boolean(existingAppointmentId);
  const requiredPerm = isEdit ? "appointments.edit" : "appointments.create";

  if (!hasPermission(ctx.clinicUser, requiredPerm)) {
    return {
      data: {
        error: isEdit
          ? "شما مجوز ویرایش نوبت (appointments.edit) را ندارید."
          : "شما مجوز ثبت نوبت جدید (appointments.create) را ندارید.",
      },
    };
  }

  let existingAppt: {
    id: string;
    clientId: string;
    serviceId: string;
    subServiceId: string | null;
    therapistId: string | null;
    spaceId: string | null;
    date: Date;
    startTime: string;
    notes: string | null;
    client: {
      id: string;
      fullName: string | null;
      user: { fullName: string | null; phone: string };
    };
    service: { id: string; title: string };
    subService: { id: string; title: string } | null;
    therapist: {
      id: string;
      jobTitle: string;
      user: { fullName: string | null };
    } | null;
    space: { id: string; name: string } | null;
  } | null = null;

  if (existingAppointmentId) {
    existingAppt = await prisma.appointment.findFirst({
      where: { id: existingAppointmentId, clinicId: ctx.clinicId },
      select: {
        id: true,
        clientId: true,
        serviceId: true,
        subServiceId: true,
        therapistId: true,
        spaceId: true,
        date: true,
        startTime: true,
        notes: true,
        client: {
          select: {
            id: true,
            fullName: true,
            user: { select: { fullName: true, phone: true } },
          },
        },
        service: { select: { id: true, title: true } },
        subService: { select: { id: true, title: true } },
        therapist: {
          select: {
            id: true,
            jobTitle: true,
            user: { select: { fullName: true } },
          },
        },
        space: { select: { id: true, name: true } },
      },
    });
    if (!existingAppt) {
      return { data: { error: "نوبت مورد نظر برای ویرایش یافت نشد." } };
    }
  }

  const clientQuery = args.clientQuery ? String(args.clientQuery).trim() : "";
  const serviceQuery = args.serviceQuery
    ? String(args.serviceQuery).trim()
    : "";
  const therapistQuery = args.therapistQuery
    ? String(args.therapistQuery).trim()
    : "";
  const spaceQuery = args.spaceQuery ? String(args.spaceQuery).trim() : "";

  let clientId = existingAppt?.clientId || "";
  let clientName =
    existingAppt?.client.fullName ||
    existingAppt?.client.user.fullName ||
    "";
  let clientPhone =
    existingAppt?.client.user.phone &&
    !existingAppt.client.user.phone.startsWith("NO_PHONE_")
      ? existingAppt.client.user.phone
      : undefined;

  if (clientQuery) {
    const clientMatches = await findClientsForAppointment(
      ctx.clinicId,
      clientQuery
    );
    const bestClient = clientMatches[0]?.item;
    if (!bestClient) {
      return {
        data: {
          error: `مراجعی نزدیک به «${clientQuery}» در کلینیک پیدا نشد. اگر مراجع جدید است و مشخصاتش را دارید، ابتدا ابزار prepare_create_client را همراه با followUpRequest (جزئیات نوبت: خدمت، تاریخ، ساعت و درمانگر) صدا بزنید.`,
        },
      };
    }
    clientId = bestClient.id;
    clientName = bestClient.fullName || bestClient.user.fullName || "بدون نام";
    clientPhone = bestClient.user.phone.startsWith("NO_PHONE_")
      ? undefined
      : bestClient.user.phone;
  }

  if (!clientId) {
    return { data: { error: "نام یا شماره مراجع برای ثبت نوبت الزامی است." } };
  }

  let serviceId = existingAppt?.serviceId || "";
  let serviceTitle = existingAppt?.service.title || "";
  let subServiceId: string | null = existingAppt?.subServiceId ?? null;
  let subServiceTitle: string | null = existingAppt?.subService?.title ?? null;

  if (serviceQuery) {
    const resolvedSrv = await resolveServiceAndSubService(
      ctx.clinicId,
      ctx.clinicUser,
      serviceQuery
    );
    if (!resolvedSrv) {
      return {
        data: {
          error: `خدمتی نزدیک به «${serviceQuery}» در کاتالوگ مطب یافت نشد.`,
        },
      };
    }
    serviceId = resolvedSrv.serviceId;
    serviceTitle = resolvedSrv.serviceTitle;
    subServiceId = resolvedSrv.subServiceId;
    subServiceTitle = resolvedSrv.subServiceTitle;
  }

  if (!serviceId) {
    return { data: { error: "نام خدمت برای ثبت نوبت الزامی است." } };
  }

  const resolvedDate =
    args.dateJalali || args.dayOffset !== undefined
      ? resolveRequestedDate(args.dateJalali, args.dayOffset)
      : existingAppt
      ? (() => {
          const d = resolveCalendarDate(existingAppt.date);
          return d
            ? {
                utcMidnight: d.utcMidnight,
                jalaliDisplay: d.jalaliDisplay,
                dateIso: toUtcDateIso(d.utcMidnight),
              }
            : null;
        })()
      : resolveRequestedDate(undefined, 0);

  if (!resolvedDate) {
    return {
      data: {
        error: "تاریخ نوبت معتبر نیست. لطفاً تاریخ شمسی صحیح (مثل 1405/10/15) یا روز (امروز/فردا) را مشخص کنید.",
      },
    };
  }

  const startTime =
    parseFlexibleTime(args.startTime) || existingAppt?.startTime || null;
  if (!startTime) {
    return {
      data: {
        error:
          "ساعت شروع نوبت مشخص یا معتبر نیست. لطفاً ساعت (مثلاً 16:00 یا 10:30) را مشخص کنید یا ابتدا با get_available_appointment_slots ساعت‌های آزاد را ببینید.",
      },
    };
  }

  const [therapists, spaces] = await Promise.all([
    therapistQuery
      ? prisma.clinicUser.findMany({
          where: {
            clinicId: ctx.clinicId,
            deletedAt: null,
            isActive: true,
            canBeTherapist: true,
          },
          select: {
            id: true,
            jobTitle: true,
            user: { select: { fullName: true } },
          },
        })
      : Promise.resolve([]),
    prisma.clinicSpace.findMany({
      where: { clinicId: ctx.clinicId, isActive: true },
      select: { id: true, name: true },
    }),
  ]);
  const spaceNameMap = new Map(spaces.map((s) => [s.id, s.name]));

  let therapistId: string | null = existingAppt?.therapistId ?? null;
  let therapistName: string | null =
    existingAppt?.therapist?.user.fullName ||
    existingAppt?.therapist?.jobTitle ||
    null;

  if (therapistQuery) {
    const tMatch = findBestMatches(
      therapistQuery,
      therapists,
      (t) => `${t.user.fullName || ""} ${t.jobTitle || ""}`,
      0.5,
      1
    )[0]?.item;
    if (!tMatch) {
      return {
        data: { error: `درمانگری نزدیک به «${therapistQuery}» یافت نشد.` },
      };
    }
    therapistId = tMatch.id;
    therapistName = tMatch.user.fullName || tMatch.jobTitle || "درمانگر";
  }

  let spaceId: string | null = existingAppt?.spaceId ?? null;
  if (spaceQuery) {
    const spMatch = findBestMatches(
      spaceQuery,
      spaces,
      (s) => s.name,
      0.5,
      1
    )[0]?.item;
    if (!spMatch) {
      return {
        data: { error: `اتاق یا فضایی نزدیک به «${spaceQuery}» یافت نشد.` },
      };
    }
    spaceId = spMatch.id;
  }

  const evaluation = await evaluateAppointmentSlot({
    clinicId: ctx.clinicId,
    clientId,
    serviceId,
    subServiceId,
    therapistId,
    spaceId,
    dateInput: resolvedDate.utcMidnight,
    startTime,
    bookingSource: AppointmentBookingSource.MANUAL,
    allowManualOverride: false,
    excludeAppointmentId: existingAppointmentId,
  });

  const blockingReasons = evaluation.issues
    .filter((i) => i.blocking)
    .map((i) => i.message);
  const warnings = evaluation.issues
    .filter((i) => !i.blocking)
    .map((i) => i.message);
  const hasBlockingConflict = blockingReasons.length > 0;

  let suggestedSlots: DraftAppointmentSlotOption[] = [];
  if (hasBlockingConflict) {
    const slotRes = await findAvailableSlotsForDate({
      clinicId: ctx.clinicId,
      serviceId,
      subServiceId,
      therapistId,
      spaceId,
      dateInput: resolvedDate.utcMidnight,
      includeConditionalOnCall: true,
    });
    suggestedSlots = slotRes.slots.slice(0, 8).map((s) => ({
      startTime: s.startTime,
      endTime: s.endTime,
      arrivalTime: s.arrivalTime,
      blockEndTime: s.blockEndTime,
      spaceId: s.spaceId,
      spaceName: s.spaceId ? spaceNameMap.get(s.spaceId) || null : null,
      isConditionalOnCall: s.staffStatus === StaffScheduleStatus.ON_CALL,
    }));
  }

  const resolvedSpaceId = evaluation.resolvedSpaceId;
  const resolvedSpaceName = resolvedSpaceId
    ? spaceNameMap.get(resolvedSpaceId) || existingAppt?.space?.name || null
    : null;

  const serviceDisplay = subServiceTitle
    ? `${serviceTitle} - ${subServiceTitle}`
    : serviceTitle;
  const notes =
    args.notes !== undefined
      ? String(args.notes || "").trim() || undefined
      : existingAppt?.notes || undefined;

  const payload: DraftCreateAppointmentPayload = {
    appointmentId: existingAppointmentId,
    clientId,
    clientName,
    clientPhone,
    serviceId,
    serviceTitle,
    subServiceId,
    subServiceTitle,
    therapistId,
    therapistName,
    spaceId: resolvedSpaceId,
    spaceName: resolvedSpaceName,
    dateIso: resolvedDate.dateIso,
    dateJalali: resolvedDate.jalaliDisplay,
    startTime: evaluation.computed?.startTime || startTime,
    arrivalTime: evaluation.computed?.arrivalTime,
    endTime: evaluation.computed?.endTime,
    blockEndTime: evaluation.computed?.blockEndTime,
    notes,
    hasBlockingConflict,
    canOverrideManually: evaluation.canOverrideManually,
    allowManualOverride: false,
    conflictReasons: blockingReasons,
    warnings,
    suggestedSlots,
  };

  return {
    data: {
      status: hasBlockingConflict ? "DRAFT_WITH_CONFLICT" : "DRAFT_READY",
      isEdit,
      client: clientName,
      service: serviceDisplay,
      therapist: therapistName,
      space: resolvedSpaceName,
      dateJalali: resolvedDate.jalaliDisplay,
      startTime: payload.startTime,
      endTime: payload.endTime,
      hasBlockingConflict,
      ...(hasBlockingConflict ? { conflictReasons: blockingReasons } : {}),
      ...(warnings.length > 0 ? { warnings } : {}),
      ...(suggestedSlots.length > 0
        ? { suggestedTimes: suggestedSlots.map((s) => s.startTime) }
        : {}),
    },
    draftAction: {
      type: "CREATE_APPOINTMENT",
      title: isEdit ? "تایید ویرایش / جابه‌جایی نوبت" : "تایید ثبت نوبت جدید",
      summary: `نوبت «${serviceDisplay}» برای «${clientName}» در تاریخ ${resolvedDate.jalaliDisplay} ساعت ${payload.startTime}`,
      payload,
    },
  };
}

export async function executePrepareCancelAppointment(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  if (
    !hasPermission(ctx.clinicUser, "appointments.delete") &&
    !hasPermission(ctx.clinicUser, "appointments.edit")
  ) {
    return {
      data: { error: "شما مجوز لغو نوبت (appointments.delete) را ندارید." },
    };
  }

  const appointmentId = args.appointmentId
    ? String(args.appointmentId).trim()
    : "";
  const clientQuery = args.clientQuery ? String(args.clientQuery).trim() : "";
  const cancellationReason =
    String(args.cancellationReason || "").trim() || "لغو توسط کلینیک";

  const apptSelect = {
    id: true,
    date: true,
    startTime: true,
    endTime: true,
    status: true,
    depositAmount: true,
    depositPolicy: true,
    depositStatus: true,
    client: {
      select: {
        fullName: true,
        user: { select: { fullName: true, phone: true } },
      },
    },
    service: { select: { title: true } },
    subService: { select: { title: true } },
    therapist: { select: { user: { select: { fullName: true } } } },
    space: { select: { name: true } },
  } as const;

  let candidates: Array<{
    id: string;
    date: Date;
    startTime: string;
    endTime: string;
    status: AppointmentStatus;
    depositAmount: number;
    depositPolicy: string | null;
    depositStatus: string | null;
    client: {
      fullName: string | null;
      user: { fullName: string | null; phone: string };
    };
    service: { title: string };
    subService: { title: string } | null;
    therapist: { user: { fullName: string | null } } | null;
    space: { name: string } | null;
  }> = [];

  if (appointmentId) {
    const found = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        clinicId: ctx.clinicId,
        status: { not: AppointmentStatus.CANCELED },
      },
      select: apptSelect,
    });
    if (found) candidates = [found];
  } else if (clientQuery) {
    const clientMatches = await findClientsForAppointment(
      ctx.clinicId,
      clientQuery
    );
    const bestClient = clientMatches[0]?.item;
    if (!bestClient) {
      return {
        data: { error: `مراجعی نزدیک به «${clientQuery}» یافت نشد.` },
      };
    }

    const hasDate =
      Boolean(args.dateJalali && String(args.dateJalali).trim()) ||
      args.dayOffset !== undefined;
    const resolvedDate = hasDate
      ? resolveRequestedDate(args.dateJalali, args.dayOffset)
      : null;

    const today = resolveRequestedDate(undefined, 0)!;
    const dateFilter = resolvedDate
      ? {
          gte: resolvedDate.utcMidnight,
          lte: new Date(resolvedDate.utcMidnight.getTime() + 24 * 60 * 60 * 1000 - 1),
        }
      : { gte: today.utcMidnight };

    candidates = await prisma.appointment.findMany({
      where: {
        clinicId: ctx.clinicId,
        clientId: bestClient.id,
        date: dateFilter,
        status: {
          in: [
            AppointmentStatus.PENDING,
            AppointmentStatus.CONFIRMED,
            AppointmentStatus.IN_PROGRESS,
          ],
        },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 6,
      select: apptSelect,
    });
  } else {
    return {
      data: {
        error: "برای لغو نوبت باید شناسه نوبت یا نام/موبایل مراجع مشخص شود.",
      },
    };
  }

  if (candidates.length === 0) {
    return {
      data: { error: "نوبت فعالی با این مشخصات برای لغو پیدا نشد." },
    };
  }

  if (candidates.length > 1) {
    return {
      data: {
        status: "MULTIPLE_APPOINTMENTS",
        appointments: candidates.map((a) => ({
          id: a.id,
          dateJalali: resolveCalendarDate(a.date)?.jalaliDisplay || "",
          startTime: a.startTime,
          service: a.subService
            ? `${a.service.title} - ${a.subService.title}`
            : a.service.title,
          therapist: a.therapist?.user.fullName || undefined,
        })),
        instruction:
          "چند نوبت فعال برای این مراجع یافت شد. کوتاه از کاربر بپرس کدام نوبت (با ذکر تاریخ و ساعت) باید لغو شود.",
      },
    };
  }

  const target = candidates[0];
  const dateJalali = resolveCalendarDate(target.date)?.jalaliDisplay || "";
  const clientName =
    target.client.fullName || target.client.user.fullName || "بدون نام";
  const clientPhone = target.client.user.phone.startsWith("NO_PHONE_")
    ? undefined
    : target.client.user.phone;
  const serviceLabel = target.subService
    ? `${target.service.title} - ${target.subService.title}`
    : target.service.title;

  const payload: DraftCancelAppointmentPayload = {
    appointmentId: target.id,
    clientName,
    clientPhone,
    serviceLabel,
    therapistName: target.therapist?.user.fullName || null,
    spaceName: target.space?.name || null,
    dateJalali,
    startTime: target.startTime,
    endTime: target.endTime,
    status: target.status,
    depositAmount: target.depositAmount,
    depositPolicy: target.depositPolicy,
    depositStatus: target.depositStatus,
    cancellationReason,
  };

  return {
    data: {
      status: "DRAFT_READY",
      client: clientName,
      service: serviceLabel,
      dateJalali,
      startTime: target.startTime,
      depositAmount: target.depositAmount,
    },
    draftAction: {
      type: "CANCEL_APPOINTMENT",
      title: "تایید لغو نوبت مراجع",
      summary: `لغو نوبت «${serviceLabel}» برای «${clientName}» در تاریخ ${dateJalali} ساعت ${target.startTime}`,
      payload,
    },
  };
}
