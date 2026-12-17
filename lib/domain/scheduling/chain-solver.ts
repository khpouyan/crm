import { prisma } from "@/lib/core/prisma";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { toJalali } from "@/lib/localization/jalali";
import {
  findAvailableSlotsForDate,
  resolveCalendarDate,
  timeToMinutes,
} from "./availability";

export interface ChainServiceRequest {
  serviceId: string;
  subServiceId?: string | null;
  therapistId?: string | null;
  durationOverrideMinutes?: number | null;
}

export interface ChainedSlotLeg {
  serviceId: string;
  startTime: string;
  endTime: string;
  therapistId: string | null;
  therapistName: string | null;
  spaceId: string | null;
  gapFromPreviousMinutes: number;
  isMergedWithPrevious: boolean;
}

export interface ChainedBookingPackage {
  id: string;
  startTime: string;
  endTime: string;
  totalGapMinutes: number;
  hasMergedLegs: boolean;
  legs: ChainedSlotLeg[];
}

export interface AlternativeDaySuggestion {
  jalaliDate: string;
  weekdayName: string;
  firstStartTime: string;
  packagesCount: number;
}

export interface ChainSolverResult {
  packages: ChainedBookingPackage[];
  alternativeDays: AlternativeDaySuggestion[];
  reason?: string;
}

interface CandidateSlot {
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
  therapistId: string | null;
  therapistName: string | null;
  spaceId: string | null;
}

const PERSIAN_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];

function utcDateToJalaliInfo(dt: Date): {
  jalaliDate: string;
  weekdayName: string;
} {
  const localRef = new Date(
    dt.getUTCFullYear(),
    dt.getUTCMonth(),
    dt.getUTCDate(),
    12,
    0,
    0
  );
  const j = toJalali(localRef);
  const weekdayIdx = (dt.getUTCDay() + 1) % 7;
  return {
    jalaliDate: `${j.jy}/${String(j.jm).padStart(2, "0")}/${String(
      j.jd
    ).padStart(2, "0")}`,
    weekdayName: PERSIAN_WEEKDAYS[weekdayIdx] || "",
  };
}

async function getCandidateSlotsForItemOnDate(params: {
  clinicId: string;
  item: ChainServiceRequest;
  dateUtc: Date;
  eligibleStaffByService: Map<
    string,
    Array<{ id: string; fullName: string }>
  >;
  signal?: AbortSignal;
}): Promise<CandidateSlot[]> {
  const { clinicId, item, dateUtc, eligibleStaffByService, signal } = params;
  if (signal?.aborted) return [];

  if (!item.therapistId || item.therapistId === "ANY") {
    const staffList = eligibleStaffByService.get(item.serviceId) || [];
    const byKey = new Map<string, CandidateSlot>();

    for (const st of staffList) {
      if (signal?.aborted) return [];
      const res = await findAvailableSlotsForDate({
        clinicId,
        serviceId: item.serviceId,
        subServiceId: item.subServiceId || null,
        therapistId: st.id,
        dateInput: dateUtc,
        includeConditionalOnCall: false,
        durationOverrideMinutes: item.durationOverrideMinutes,
      });

      for (const s of res.slots) {
        const key = `${s.startTime}|${st.id}`;
        if (!byKey.has(key)) {
          byKey.set(key, {
            startTime: s.startTime,
            endTime: s.endTime,
            startMin: timeToMinutes(s.startTime),
            endMin: timeToMinutes(s.endTime),
            therapistId: st.id,
            therapistName: st.fullName,
            spaceId: s.spaceId,
          });
        }
      }
    }

    return Array.from(byKey.values()).sort((a, b) => a.startMin - b.startMin);
  }

  const res = await findAvailableSlotsForDate({
    clinicId,
    serviceId: item.serviceId,
    subServiceId: item.subServiceId || null,
    therapistId: item.therapistId,
    dateInput: dateUtc,
    includeConditionalOnCall: false,
    durationOverrideMinutes: item.durationOverrideMinutes,
  });

  const staffName =
    eligibleStaffByService
      .get(item.serviceId)
      ?.find((s) => s.id === item.therapistId)?.fullName || null;

  return res.slots
    .map((s) => ({
      startTime: s.startTime,
      endTime: s.endTime,
      startMin: timeToMinutes(s.startTime),
      endMin: timeToMinutes(s.endTime),
      therapistId: item.therapistId ?? null,
      therapistName: staffName,
      spaceId: s.spaceId,
    }))
    .sort((a, b) => a.startMin - b.startMin);
}

function solveChainsForDay(params: {
  items: ChainServiceRequest[];
  candidatesPerItem: CandidateSlot[][];
  maxGapMinutes: number;
  maxPackages: number;
  signal?: AbortSignal;
}): ChainedBookingPackage[] {
  const { items, candidatesPerItem, maxGapMinutes, maxPackages, signal } = params;
  const n = items.length;
  if (n === 0 || signal?.aborted) return [];
  if (candidatesPerItem.some((list) => list.length === 0)) return [];

  const results: ChainedBookingPackage[] = [];
  const seenSignatures = new Set<string>();
  const current: Array<{ idx: number; slot: CandidateSlot }> = [];

  function dfs(depth: number) {
    if (signal?.aborted || results.length >= maxPackages * 3) return;

    if (depth === n) {
      const ordered = [...current].sort(
        (a, b) => a.slot.startMin - b.slot.startMin
      );

      let totalGap = 0;
      let hasMerged = false;

      for (let i = 1; i < ordered.length; i++) {
        const prev = ordered[i - 1].slot;
        const curr = ordered[i].slot;
        const gap = curr.startMin - prev.endMin;
        if (gap < 0 || gap > maxGapMinutes) return;
        totalGap += gap;
        if (
          gap === 0 &&
          prev.therapistId &&
          prev.therapistId === curr.therapistId
        ) {
          hasMerged = true;
        }
      }

      const gapByOriginalIdx = new Map<
        number,
        { gap: number; merged: boolean }
      >();
      for (let i = 0; i < ordered.length; i++) {
        if (i === 0) {
          gapByOriginalIdx.set(ordered[i].idx, { gap: 0, merged: false });
        } else {
          const prev = ordered[i - 1].slot;
          const curr = ordered[i].slot;
          const gap = curr.startMin - prev.endMin;
          const merged =
            gap === 0 &&
            Boolean(prev.therapistId && prev.therapistId === curr.therapistId);
          gapByOriginalIdx.set(ordered[i].idx, { gap, merged });
        }
      }

      const legs: ChainedSlotLeg[] = items.map((item, idx) => {
        const found = current.find((c) => c.idx === idx)!.slot;
        const meta = gapByOriginalIdx.get(idx) || { gap: 0, merged: false };
        return {
          serviceId: item.serviceId,
          startTime: found.startTime,
          endTime: found.endTime,
          therapistId: found.therapistId,
          therapistName: found.therapistName,
          spaceId: found.spaceId,
          gapFromPreviousMinutes: meta.gap,
          isMergedWithPrevious: meta.merged,
        };
      });

      const sig = legs.map((l) => `${l.serviceId}:${l.startTime}`).join("|");
      if (seenSignatures.has(sig)) return;
      seenSignatures.add(sig);

      results.push({
        id: sig,
        startTime: ordered[0].slot.startTime,
        endTime: ordered[ordered.length - 1].slot.endTime,
        totalGapMinutes: totalGap,
        hasMergedLegs: hasMerged,
        legs,
      });
      return;
    }

    const candidates = candidatesPerItem[depth];
    for (const cand of candidates) {
      if (signal?.aborted) return;

      let compatible = true;
      for (const chosen of current) {
        const overlaps =
          cand.startMin < chosen.slot.endMin &&
          chosen.slot.startMin < cand.endMin;
        if (overlaps) {
          compatible = false;
          break;
        }
      }
      if (!compatible) continue;

      if (current.length > 0) {
        const minStart = Math.min(
          cand.startMin,
          ...current.map((c) => c.slot.startMin)
        );
        const maxEnd = Math.max(
          cand.endMin,
          ...current.map((c) => c.slot.endMin)
        );
        const sumDurations =
          cand.endMin -
          cand.startMin +
          current.reduce((acc, c) => acc + (c.slot.endMin - c.slot.startMin), 0);
        if (maxEnd - minStart - sumDurations > maxGapMinutes * (n - 1)) {
          continue;
        }
      }

      current.push({ idx: depth, slot: cand });
      dfs(depth + 1);
      current.pop();
    }
  }

  dfs(0);

  return results
    .sort((a, b) => {
      if (a.totalGapMinutes !== b.totalGapMinutes) {
        return a.totalGapMinutes - b.totalGapMinutes;
      }
      if (a.hasMergedLegs !== b.hasMergedLegs) {
        return a.hasMergedLegs ? -1 : 1;
      }
      return a.startTime.localeCompare(b.startTime);
    })
    .slice(0, maxPackages);
}

export async function findChainedBookingPackages(params: {
  clinicId: string;
  dateInput: string;
  items: ChainServiceRequest[];
  maxGapMinutes?: number;
  maxPackages?: number;
  scanAlternativeDays?: boolean;
  signal?: AbortSignal;
}): Promise<ChainSolverResult> {
  if (params.signal?.aborted) {
    return { packages: [], alternativeDays: [] };
  }

  const resolvedDate = resolveCalendarDate(
    normalizePersianDigits(params.dateInput)
  );
  if (!resolvedDate) {
    return {
      packages: [],
      alternativeDays: [],
      reason: "تاریخ انتخاب‌شده معتبر نیست.",
    };
  }

  const maxGapMinutes = params.maxGapMinutes ?? 30;
  const maxPackages = params.maxPackages ?? 8;

  const allStaff = await prisma.clinicUser.findMany({
    where: {
      clinicId: params.clinicId,
      deletedAt: null,
      isActive: true,
    },
    include: {
      user: { select: { fullName: true } },
      assignedServices: { select: { id: true } },
    },
  });

  if (params.signal?.aborted) {
    return { packages: [], alternativeDays: [] };
  }

  const eligibleStaffByService = new Map<
    string,
    Array<{ id: string; fullName: string }>
  >();

  for (const item of params.items) {
    if (eligibleStaffByService.has(item.serviceId)) continue;
    const eligible = allStaff
      .filter(
        (st) =>
          st.hasAllServicesAccess ||
          st.assignedServices.some((a) => a.id === item.serviceId)
      )
      .map((st) => ({
        id: st.id,
        fullName: st.user.fullName || st.jobTitle,
      }));
    eligibleStaffByService.set(item.serviceId, eligible);
  }

  const candidatesPerItem = await Promise.all(
    params.items.map((item) =>
      getCandidateSlotsForItemOnDate({
        clinicId: params.clinicId,
        item,
        dateUtc: resolvedDate.utcMidnight,
        eligibleStaffByService,
        signal: params.signal,
      })
    )
  );

  if (params.signal?.aborted) {
    return { packages: [], alternativeDays: [] };
  }

  const packages = solveChainsForDay({
    items: params.items,
    candidatesPerItem,
    maxGapMinutes,
    maxPackages,
    signal: params.signal,
  });

  if (packages.length > 0 || params.scanAlternativeDays === false) {
    return {
      packages,
      alternativeDays: [],
    };
  }

  const nextDayStart = new Date(
    resolvedDate.utcMidnight.getTime() + 24 * 60 * 60 * 1000
  );
  const scanEnd = new Date(
    resolvedDate.utcMidnight.getTime() + 14 * 24 * 60 * 60 * 1000
  );

  const openWorkingDays = await prisma.clinicWorkingDay.findMany({
    where: {
      clinicId: params.clinicId,
      isClinicHoliday: false,
      date: {
        gte: nextDayStart,
        lte: scanEnd,
      },
    },
    orderBy: { date: "asc" },
    select: { date: true },
  });

  const alternativeDays: AlternativeDaySuggestion[] = [];

  for (const wd of openWorkingDays) {
    if (params.signal?.aborted || alternativeDays.length >= 3) break;

    const altCandidates = await Promise.all(
      params.items.map((item) =>
        getCandidateSlotsForItemOnDate({
          clinicId: params.clinicId,
          item,
          dateUtc: wd.date,
          eligibleStaffByService,
          signal: params.signal,
        })
      )
    );

    if (params.signal?.aborted) break;

    const altPackages = solveChainsForDay({
      items: params.items,
      candidatesPerItem: altCandidates,
      maxGapMinutes,
      maxPackages: 4,
      signal: params.signal,
    });

    if (altPackages.length > 0) {
      const info = utcDateToJalaliInfo(wd.date);
      alternativeDays.push({
        jalaliDate: info.jalaliDate,
        weekdayName: info.weekdayName,
        firstStartTime: altPackages[0].startTime,
        packagesCount: altPackages.length,
      });
    }
  }

  return {
    packages: [],
    alternativeDays,
    reason:
      alternativeDays.length > 0
        ? "در این تاریخ امکان انجام هم‌زمان و پیوسته همه خدمات انتخابی وجود ندارد. می‌توانید یکی از روزهای پیشنهادی زیر را انتخاب کنید یا زمان هر خدمت را جداگانه تنظیم نمایید."
        : "در این تاریخ و ۱۴ روز کاری آینده زمان پیوسته‌ای برای انجام هم‌زمان همه خدمات یافت نشد. می‌توانید از حالت «انتخاب دستی جداگانه» برای رزرو در روزهای مختلف استفاده کنید.",
  };
}
