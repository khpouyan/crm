import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/core/prisma";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  findAvailableSlotsForDate,
  timeToMinutes,
  type AvailableSlotSuggestion,
} from "@/lib/domain/scheduling/availability";
import {
  findChainedBookingPackages,
  type ChainServiceRequest,
} from "@/lib/domain/scheduling/chain-solver";
import type { PublicSlotOption } from "@/app/book/[slug]/actions";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const signal = request.signal;

    if (signal.aborted) {
      return NextResponse.json({ success: false, aborted: true }, { status: 499 });
    }

    const setting = await prisma.onlineBookingSetting.findUnique({
      where: { slug },
      select: { clinicId: true, isEnabled: true },
    });

    if (!setting || !setting.isEnabled) {
      return NextResponse.json({
        success: false,
        slots: [],
        packages: [],
        alternativeDays: [],
        reason: "نوبت‌دهی آنلاین برای این کلینیک فعال نیست.",
      });
    }

    const body = await request.json();
    const mode = body?.mode === "chain" ? "chain" : "single";

    if (mode === "chain") {
      // فقط حالت زنجیره‌ای چندخدمتی نیازمند ماژول smart_multi_booking است
      const hasMultiModule = await hasClinicModuleAccess(
        setting.clinicId,
        "smart_multi_booking"
      );
      if (!hasMultiModule) {
        return NextResponse.json({
          success: false,
          packages: [],
          alternativeDays: [],
          reason: "ماژول رزرو چندخدمتی هوشمند برای این کلینیک فعال نیست.",
        });
      }

      const dateInput = String(body?.dateInput || "");
      const items = Array.isArray(body?.items)
        ? (body.items as ChainServiceRequest[])
        : [];

      const res = await findChainedBookingPackages({
        clinicId: setting.clinicId,
        dateInput,
        items,
        maxGapMinutes: 30,
        maxPackages: 8,
        scanAlternativeDays: true,
        signal,
      });

      if (signal.aborted) {
        return NextResponse.json({ success: false, aborted: true }, { status: 499 });
      }

      return NextResponse.json({
        success: true,
        packages: res.packages,
        alternativeDays: res.alternativeDays,
        reason: res.reason,
      });
    }

    // حالت تک‌خدمتی یا چند زیرسرویس (همیشه آزاد و بدون نیاز به ماژول)
    const clinicId = setting.clinicId;
    const serviceId = String(body?.serviceId || "");
    const subServiceId = body?.subServiceId ? String(body.subServiceId) : null;
    const therapistId = body?.therapistId ? String(body.therapistId) : null;
    const dateInput = String(body?.dateInput || "");
    const durationOverrideMinutes =
      typeof body?.durationOverrideMinutes === "number"
        ? body.durationOverrideMinutes
        : null;
    const excludeWindows = Array.isArray(body?.excludeWindows)
      ? (body.excludeWindows as Array<{ startTime: string; endTime: string }>)
      : [];
    const preferredAfterTime = body?.preferredAfterTime
      ? String(body.preferredAfterTime)
      : null;

    const excluded = excludeWindows.map((w) => ({
      startMin: timeToMinutes(w.startTime),
      endMin: timeToMinutes(w.endTime),
    }));
    const preferredMin = preferredAfterTime
      ? timeToMinutes(preferredAfterTime)
      : null;

    function filterAndTag(rawSlots: PublicSlotOption[]): PublicSlotOption[] {
      return rawSlots
        .filter((s) => {
          const sMin = timeToMinutes(s.startTime);
          const eMin = timeToMinutes(s.endTime);
          return !excluded.some((ex) => sMin < ex.endMin && ex.startMin < eMin);
        })
        .map((s) => {
          const sMin = timeToMinutes(s.startTime);
          const isConsecutive =
            preferredMin !== null &&
            sMin >= preferredMin &&
            sMin <= preferredMin + 30;
          return { ...s, isSuggestedConsecutive: isConsecutive };
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    }

    if (!therapistId || therapistId === "ANY") {
      const eligibleStaff = await prisma.clinicUser.findMany({
        where: {
          clinicId,
          deletedAt: null,
          isActive: true,
          OR: [
            { hasAllServicesAccess: true },
            { assignedServices: { some: { id: serviceId } } },
          ],
        },
        include: {
          user: { select: { fullName: true, phone: true } },
        },
      });

      const mergedByStart = new Map<string, PublicSlotOption>();
      let firstReason: string | undefined;

      for (const st of eligibleStaff) {
        if (signal.aborted) {
          return NextResponse.json({ success: false, aborted: true }, { status: 499 });
        }

        const res = await findAvailableSlotsForDate({
          clinicId,
          serviceId,
          subServiceId,
          therapistId: st.id,
          dateInput: normalizePersianDigits(dateInput),
          includeConditionalOnCall: false,
          durationOverrideMinutes,
        });

        if (res.slots.length === 0 && !firstReason && res.blockingReasons[0]) {
          firstReason = res.blockingReasons[0];
        }

        for (const s of res.slots) {
          if (!mergedByStart.has(s.startTime)) {
            mergedByStart.set(s.startTime, {
              startTime: s.startTime,
              endTime: s.endTime,
              therapistId: st.id,
              therapistName: st.user.fullName || st.jobTitle,
              spaceId: s.spaceId,
            });
          }
        }
      }

      const finalSlots = filterAndTag(Array.from(mergedByStart.values()));
      return NextResponse.json({
        success: true,
        slots: finalSlots,
        reason:
          finalSlots.length === 0
            ? firstReason || "در این تاریخ زمان خالی برای این خدمت یافت نشد."
            : undefined,
      });
    }

    const res = await findAvailableSlotsForDate({
      clinicId,
      serviceId,
      subServiceId,
      therapistId,
      dateInput: normalizePersianDigits(dateInput),
      includeConditionalOnCall: false,
      durationOverrideMinutes,
    });

    if (signal.aborted) {
      return NextResponse.json({ success: false, aborted: true }, { status: 499 });
    }

    const mapped: PublicSlotOption[] = res.slots.map(
      (s: AvailableSlotSuggestion) => ({
        startTime: s.startTime,
        endTime: s.endTime,
        therapistId,
        therapistName: null,
        spaceId: s.spaceId,
      })
    );

    const finalSlots = filterAndTag(mapped);
    return NextResponse.json({
      success: true,
      slots: finalSlots,
      reason:
        finalSlots.length === 0
          ? res.blockingReasons[0] ||
            "در این تاریخ زمان خالی برای پرسنل انتخاب‌شده یافت نشد."
          : undefined,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        slots: [],
        packages: [],
        alternativeDays: [],
        reason:
          err instanceof Error
            ? err.message
            : "خطا در دریافت زمان‌های خالی نوبت‌دهی.",
      },
      { status: 500 }
    );
  }
}
