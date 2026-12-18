"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Globe,
  Headphones,
  Info,
  Loader2,
  MapPin,
  Moon,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Trash2,
  User,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { MobileNumberInput } from "@/components/ui/mobile-number-input";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toastManager } from "@/components/ui/toast";
import { cn } from "@/lib/core/utils";
import { toGregorian, toJalali } from "@/lib/localization/jalali";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  isValidIranPhone,
  normalizeIranPhone,
} from "@/lib/localization/iranian-mobile";
import { isValidNationalId } from "@/lib/localization/national-id";
import {
  sendBookingOtpAction,
  submitOnlineBookingAction,
  submitSecretaryBookingRequestAction,
  type PublicSlotOption,
} from "@/app/book/[slug]/actions";
import type {
  AlternativeDaySuggestion,
  ChainedBookingPackage,
} from "@/lib/domain/scheduling/chain-solver";
import type { StaffDepositRuleItem } from "@/app/clinic-dashboard/(dashboard)/settings/appointments/online-booking/actions";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export interface PublicWorkingDayInfo {
  isClinicHoliday: boolean;
  holidayNote: string | null;
  hasMorning: boolean;
  hasAfternoon: boolean;
  hasNight: boolean;
}

export interface PublicBookingClinic {
  name: string;
  logoUrl: string | null;
  province: string | null;
  city: string | null;
  address: string | null;
  landlinePhone: string | null;
  secondaryPhone: string | null;
  website: string | null;
  instagram: string | null;
}

export interface PublicBookingSettings {
  slug: string;
  requireOtp: boolean;
  allowMultiSubService: boolean;
  allowMultiService: boolean;
  maxSecretaryRequestDates: number;
  is24Hours: boolean;
  genderFieldMode: "HIDDEN" | "OPTIONAL" | "REQUIRED";
  birthDateFieldMode: "HIDDEN" | "OPTIONAL" | "REQUIRED";
  nationalIdFieldMode: "HIDDEN" | "OPTIONAL" | "REQUIRED";
  paymentMode: "NONE" | "DEPOSIT_FIXED" | "DEPOSIT_PERCENT" | "FULL";
  depositAmount: number;
  noShowPolicy: "FORFEIT" | "WALLET_CREDIT" | "REFUND";
  staffDepositRules: StaffDepositRuleItem[];
  welcomeMessage: string | null;
}

export interface PublicBookingService {
  id: string;
  title: string;
  durationMinutes: number;
  subServices: Array<{
    id: string;
    title: string;
    price: number;
    durationMinutes: number | null;
  }>;
}

export interface PublicBookingStaff {
  id: string;
  fullName: string;
  jobTitle: string;
  specialty: string | null;
  avatarUrl: string | null;
  hasAllServicesAccess: boolean;
  assignedServiceIds: string[];
}

interface CartServiceItem {
  serviceId: string;
  subServiceIds: string[];
  staffId: string;
  dateInput: string;
  slot: PublicSlotOption | null;
}

interface SecretaryDateChoice {
  jalaliDate: string;
  shifts: Array<"MORNING" | "AFTERNOON" | "NIGHT">;
}

interface OnlineBookingClientProps {
  clinic: PublicBookingClinic;
  settings: PublicBookingSettings;
  services: PublicBookingService[];
  staff: PublicBookingStaff[];
  workingDaysByJalali: Record<string, PublicWorkingDayInfo>;
  todayJalali: { jy: number; jm: number; jd: number };
}

const PERSIAN_MONTHS = [
  "",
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

const PERSIAN_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const SHIFT_META: Record<"MORNING" | "AFTERNOON" | "NIGHT", string> = {
  MORNING: "شیفت صبح",
  AFTERNOON: "شیفت عصر",
  NIGHT: "شیفت شب",
};

function formatJalaliKey(jy: number, jm: number, jd: number): string {
  return `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
}

function getJalaliMonthDaysCount(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  const g30 = toGregorian(jy, 12, 30);
  const j30 = toJalali(g30);
  return j30.jy === jy && j30.jm === 12 && j30.jd === 30 ? 30 : 29;
}

function buildJalaliMonthCells(
  jy: number,
  jm: number,
  today: { jy: number; jm: number; jd: number }
) {
  const daysCount = getJalaliMonthDaysCount(jy, jm);
  const firstG = toGregorian(jy, jm, 1);
  const startOffset = (firstG.getDay() + 1) % 7;

  const cells: Array<
    | { empty: true; key: string }
    | {
        empty: false;
        key: string;
        jalaliKey: string;
        dayNum: number;
        isPast: boolean;
        isToday: boolean;
        isFriday: boolean;
      }
  > = [];

  for (let i = 0; i < startOffset; i++) {
    cells.push({ empty: true, key: `empty-${i}` });
  }

  for (let jd = 1; jd <= daysCount; jd++) {
    const isPast =
      jy < today.jy ||
      (jy === today.jy && jm < today.jm) ||
      (jy === today.jy && jm === today.jm && jd < today.jd);
    const isToday = jy === today.jy && jm === today.jm && jd === today.jd;
    const isFriday = (startOffset + jd - 1) % 7 === 6;
    const jalaliKey = formatJalaliKey(jy, jm, jd);

    cells.push({
      empty: false,
      key: jalaliKey,
      jalaliKey,
      dayNum: jd,
      isPast,
      isToday,
      isFriday,
    });
  }

  return cells;
}

function getPolicyDescription(policy: "FORFEIT" | "WALLET_CREDIT" | "REFUND") {
  if (policy === "WALLET_CREDIT") {
    return "در صورت لغو یا عدم مراجعه، مبلغ بیعانه به‌صورت خودکار به کیف پول شما در کلینیک اضافه می‌شود و در مراجعات بعدی قابل استفاده است.";
  }
  if (policy === "REFUND") {
    return "در صورت لغو نوبت یا عدم مراجعه، مبلغ بیعانه به حساب شما عودت داده می‌شود.";
  }
  return "توجه: در صورت عدم مراجعه در زمان مقرر، مبلغ بیعانه سوخت شده و غیرقابل استرداد است.";
}

function formatInstagramUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://instagram.com/${trimmed.replace(/^@/, "")}`;
}

function formatWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function OnlineBookingClient({
  clinic,
  settings,
  services,
  staff,
  workingDaysByJalali,
  todayJalali,
}: OnlineBookingClientProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // انتخاب رادیویی در صفحه ورودی (به‌صورت پیش‌فرض هیچ‌کدام انتخاب نیست)
  const [selectedEntryMode, setSelectedEntryMode] = React.useState<
    null | "secretary" | "online"
  >(null);

  // حالت رزرو فعال
  const [bookingMode, setBookingMode] = React.useState<
    null | "secretary" | "online"
  >(null);

  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [serviceSearch, setServiceSearch] = React.useState("");
  const [expandedServiceId, setExpandedServiceId] = React.useState<string>("");

  const [cart, setCart] = React.useState<CartServiceItem[]>([]);
  const [activeSlotIdx, setActiveSlotIdx] = React.useState(0);
  const [multiTimeMode, setMultiTimeMode] = React.useState<"chain" | "manual">(
    "chain"
  );
  const [chainDate, setChainDate] = React.useState<string>("");

  const [secretaryDates, setSecretaryDates] = React.useState<
    SecretaryDateChoice[]
  >([]);

  const [viewMonth, setViewMonth] = React.useState<{ jy: number; jm: number }>({
    jy: todayJalali.jy,
    jm: todayJalali.jm,
  });

  const searchAbortRef = React.useRef<AbortController | null>(null);
  const abortActiveSearch = React.useCallback(() => {
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }
    setSlotsLoading(false);
    setChainLoading(false);
  }, []);

  const [slots, setSlots] = React.useState<PublicSlotOption[]>([]);
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [slotsReason, setSlotsReason] = React.useState<string | null>(null);

  const [chainPackages, setChainPackages] = React.useState<
    ChainedBookingPackage[]
  >([]);
  const [chainAltDays, setChainAltDays] = React.useState<
    AlternativeDaySuggestion[]
  >([]);
  const [chainLoading, setChainLoading] = React.useState(false);
  const [chainReason, setChainReason] = React.useState<string | null>(null);

  // اطلاعات مراجع و OTP
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [otpSent, setOtpSent] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");
  const [otpSending, setOtpSending] = React.useState(false);
  const [gender, setGender] = React.useState("NONE");
  const [birthDate, setBirthDate] = React.useState("");
  const [nationalId, setNationalId] = React.useState("");
  const [notes, setNotes] = React.useState("");

  // ثبت نهایی
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [secretaryReceiptDone, setSecretaryReceiptDone] = React.useState(false);
  const [receipt, setReceipt] = React.useState<{
    clinicName: string;
    statusLabel: string;
    totalDepositAmount: number;
    items: Array<{
      serviceTitle: string;
      subServiceTitles: string[];
      jalaliDate: string;
      startTime: string;
      endTime: string;
    }>;
  } | null>(null);

  const normalizedNationalId = normalizePersianDigits(nationalId)
    .replace(/\D/g, "")
    .trim();
  const isNationalIdInvalid =
    normalizedNationalId !== "" && !isValidNationalId(normalizedNationalId);

  const serviceMap = React.useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );

  const staffMap = React.useMemo(
    () => new Map(staff.map((st) => [st.id, st])),
    [staff]
  );

  function getEligibleStaffForService(serviceId: string): PublicBookingStaff[] {
    return staff.filter(
      (st) =>
        st.hasAllServicesAccess || st.assignedServiceIds.includes(serviceId)
    );
  }

  function getDefaultStaffIdForService(serviceId: string): string {
    const eligible = getEligibleStaffForService(serviceId);
    return eligible.length === 1 ? eligible[0].id : "ANY";
  }

  // آیا باید مرحله انتخاب پرسنل به‌صورت خودکار رد شود؟ (وقتی هر خدمت در سبد حداکثر ۱ پرسنل دارد)
  function canSkipStaffStepForItems(items: CartServiceItem[]): boolean {
    if (items.length === 0) return false;
    return items.every(
      (it) => getEligibleStaffForService(it.serviceId).length <= 1
    );
  }

  const shouldSkipStaffStep = React.useMemo(
    () => canSkipStaffStepForItems(cart),
    [cart, staff]
  );

  function goNextAfterServices(items: CartServiceItem[]) {
    if (canSkipStaffStepForItems(items)) {
      setActiveSlotIdx(0);
      setMultiTimeMode("chain");
      setChainDate("");
      setViewMonth({ jy: todayJalali.jy, jm: todayJalali.jm });
      setStep(3);
    } else {
      setStep(2);
    }
  }

  function getCartItemMetrics(item: CartServiceItem) {
    const srv = serviceMap.get(item.serviceId);
    if (!srv) return { duration: 30, price: 0, subTitles: [] as string[] };
    const selectedSubs = srv.subServices.filter((s) =>
      item.subServiceIds.includes(s.id)
    );
    if (selectedSubs.length === 0) {
      return { duration: srv.durationMinutes, price: 0, subTitles: [] };
    }
    const duration = selectedSubs.reduce(
      (acc, s) => acc + (s.durationMinutes ?? srv.durationMinutes),
      0
    );
    const price = selectedSubs.reduce((acc, s) => acc + (s.price || 0), 0);
    return {
      duration,
      price,
      subTitles: selectedSubs.map((s) => s.title),
    };
  }

  const cartSummary = React.useMemo(() => {
    let totalDuration = 0;
    let totalPrice = 0;
    for (const item of cart) {
      const m = getCartItemMetrics(item);
      totalDuration += m.duration;
      totalPrice += m.price;
    }
    return { totalDuration, totalPrice, count: cart.length };
  }, [cart, serviceMap]);

  const monthCells = React.useMemo(
    () => buildJalaliMonthCells(viewMonth.jy, viewMonth.jm, todayJalali),
    [viewMonth.jy, viewMonth.jm, todayJalali]
  );

  const monthsAhead =
    (viewMonth.jy - todayJalali.jy) * 12 + (viewMonth.jm - todayJalali.jm);
  const canGoPrevMonth = monthsAhead > 0;
  const canGoNextMonth = monthsAhead < 6;

  const isMultiChainView =
    bookingMode === "online" && cart.length > 1 && multiTimeMode === "chain";
  const activeCartItem = cart[activeSlotIdx] || null;

  const effectiveAllowMultiService =
    bookingMode === "secretary" ? true : settings.allowMultiService;
  const effectiveAllowMultiSubService =
    bookingMode === "secretary" ? true : settings.allowMultiSubService;

  function jumpToDate(nextDate: string) {
    abortActiveSearch();
    const parts = nextDate.split("/").map(Number);
    if (parts.length === 3 && parts[0] && parts[1]) {
      setViewMonth({ jy: parts[0], jm: parts[1] });
    }
    if (isMultiChainView) {
      setChainDate(nextDate);
    } else {
      setCart((prev) =>
        prev.map((it, idx) =>
          idx === activeSlotIdx ? { ...it, dateInput: nextDate, slot: null } : it
        )
      );
    }
  }

  function handlePrevMonth() {
    if (!canGoPrevMonth) return;
    abortActiveSearch();
    const nextJy = viewMonth.jm === 1 ? viewMonth.jy - 1 : viewMonth.jy;
    const nextJm = viewMonth.jm === 1 ? 12 : viewMonth.jm - 1;
    setViewMonth({ jy: nextJy, jm: nextJm });
  }

  function handleNextMonth() {
    if (!canGoNextMonth) return;
    abortActiveSearch();
    const nextJy = viewMonth.jm === 12 ? viewMonth.jy + 1 : viewMonth.jy;
    const nextJm = viewMonth.jm === 12 ? 1 : viewMonth.jm + 1;
    setViewMonth({ jy: nextJy, jm: nextJm });
  }

  function getAvailableShiftsForDate(
    jalaliKey: string
  ): Array<"MORNING" | "AFTERNOON" | "NIGHT"> {
    const info = workingDaysByJalali[jalaliKey];
    if (!info) {
      return settings.is24Hours
        ? ["MORNING", "AFTERNOON", "NIGHT"]
        : ["MORNING", "AFTERNOON"];
    }
    const list: Array<"MORNING" | "AFTERNOON" | "NIGHT"> = [];
    if (info.hasMorning) list.push("MORNING");
    if (info.hasAfternoon) list.push("AFTERNOON");
    if (info.hasNight || settings.is24Hours) list.push("NIGHT");
    return list.length > 0 ? list : ["MORNING", "AFTERNOON"];
  }

  function handleToggleSecretaryDate(jalaliKey: string) {
    const exists = secretaryDates.find((d) => d.jalaliDate === jalaliKey);
    if (exists) {
      setSecretaryDates((prev) =>
        prev.filter((d) => d.jalaliDate !== jalaliKey)
      );
      return;
    }

    const maxDates = settings.maxSecretaryRequestDates || 5;
    if (secretaryDates.length >= maxDates) {
      toastManager.add({
        type: "error",
        title: "سقف انتخاب تاریخ",
        description: `حداکثر ${maxDates.toLocaleString(
          "fa-IR"
        )} تاریخ می‌توانید انتخاب کنید.`,
      });
      return;
    }

    const availShifts = getAvailableShiftsForDate(jalaliKey);
    setSecretaryDates((prev) =>
      [...prev, { jalaliDate: jalaliKey, shifts: [availShifts[0]] }].sort(
        (a, b) => a.jalaliDate.localeCompare(b.jalaliDate)
      )
    );
  }

  function handleToggleSecretaryShift(
    jalaliKey: string,
    shift: "MORNING" | "AFTERNOON" | "NIGHT"
  ) {
    setSecretaryDates((prev) =>
      prev.map((d) => {
        if (d.jalaliDate !== jalaliKey) return d;
        const has = d.shifts.includes(shift);
        if (has && d.shifts.length === 1) {
          toastManager.add({
            type: "error",
            title: "حداقل یک شیفت",
            description: "برای هر تاریخ باید حداقل یک شیفت انتخاب شده باشد.",
          });
          return d;
        }
        return {
          ...d,
          shifts: has
            ? d.shifts.filter((s) => s !== shift)
            : [...d.shifts, shift],
        };
      })
    );
  }

  const filteredServices = React.useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.subServices.some((sub) => sub.title.toLowerCase().includes(q))
    );
  }, [services, serviceSearch]);

  const effectivePaymentInfo = React.useMemo(() => {
    if (bookingMode !== "online") {
      return { amount: 0, policy: settings.noShowPolicy };
    }

    let totalAmount = 0;
    let primaryPolicy: "FORFEIT" | "WALLET_CREDIT" | "REFUND" =
      settings.noShowPolicy;

    for (const item of cart) {
      const resolvedTherapistId =
        item.slot?.therapistId || (item.staffId !== "ANY" ? item.staffId : null);
      const staffRule = resolvedTherapistId
        ? settings.staffDepositRules.find(
            (r) => r.clinicUserId === resolvedTherapistId
          )
        : undefined;

      const mode = staffRule ? staffRule.paymentMode : settings.paymentMode;
      const depositVal = staffRule
        ? staffRule.depositAmount
        : settings.depositAmount;
      if (
        staffRule &&
        staffRule.noShowPolicy &&
        staffRule.noShowPolicy !== "INHERIT"
      ) {
        primaryPolicy = staffRule.noShowPolicy;
      }

      const { price } = getCartItemMetrics(item);
      if (mode === "DEPOSIT_FIXED") totalAmount += Math.max(0, depositVal);
      else if (mode === "DEPOSIT_PERCENT")
        totalAmount += Math.max(0, Math.round((price * depositVal) / 100));
      else if (mode === "FULL") totalAmount += Math.max(0, price);
    }

    return { amount: totalAmount, policy: primaryPolicy };
  }, [bookingMode, cart, settings, serviceMap]);

  const needsPaymentStep =
    bookingMode === "online" && effectivePaymentInfo.amount > 0;

  function getStaffDepositBadge(staffId: string): string | null {
    if (bookingMode !== "online") return null;
    const rule = settings.staffDepositRules.find(
      (r) => r.clinicUserId === staffId
    );
    const mode = rule ? rule.paymentMode : settings.paymentMode;
    if (mode === "NONE") return null;
    if (mode === "FULL") return "پرداخت کامل";
    return "نیازمند بیعانه";
  }

  // ۱. دریافت بسته‌های زنجیره‌ای هوشمند (فقط حالت آنلاین)
  React.useEffect(() => {
    if (bookingMode !== "online" || step !== 3 || !isMultiChainView || !chainDate) {
      setChainPackages([]);
      setChainAltDays([]);
      setChainReason(null);
      return;
    }

    abortActiveSearch();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setChainLoading(true);
    setChainReason(null);
    setChainPackages([]);
    setChainAltDays([]);

    fetch(`/api/book/${encodeURIComponent(settings.slug)}/slots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        mode: "chain",
        dateInput: chainDate,
        items: cart.map((it) => {
          const m = getCartItemMetrics(it);
          return {
            serviceId: it.serviceId,
            subServiceId: it.subServiceIds[0] || null,
            therapistId: it.staffId,
            durationOverrideMinutes:
              it.subServiceIds.length > 1 ? m.duration : null,
          };
        }),
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (controller.signal.aborted) return;
        setChainPackages(res.packages || []);
        setChainAltDays(res.alternativeDays || []);
        setChainReason(res.reason || null);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        setChainReason("خطا در محاسبه پیشنهادهای هوشمند.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setChainLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [bookingMode, step, isMultiChainView, chainDate, settings.slug, cart.length]);

  // ۲. دریافت اسلات‌های تک‌خدمتی یا حالت دستی (فقط حالت آنلاین)
  React.useEffect(() => {
    if (
      bookingMode !== "online" ||
      step !== 3 ||
      isMultiChainView ||
      !activeCartItem ||
      !activeCartItem.dateInput
    ) {
      setSlots([]);
      setSlotsReason(null);
      return;
    }

    abortActiveSearch();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setSlotsLoading(true);
    setSlotsReason(null);

    const metrics = getCartItemMetrics(activeCartItem);
    const durationOverride =
      activeCartItem.subServiceIds.length > 1 ? metrics.duration : null;

    const sameDayOtherSlots = cart
      .filter(
        (it, idx) =>
          idx !== activeSlotIdx &&
          it.slot !== null &&
          it.dateInput === activeCartItem.dateInput
      )
      .map((it) => ({
        startTime: it.slot!.startTime,
        endTime: it.slot!.endTime,
      }));

    const prevItem = activeSlotIdx > 0 ? cart[activeSlotIdx - 1] : null;
    const preferredAfterTime =
      prevItem?.slot && prevItem.dateInput === activeCartItem.dateInput
        ? prevItem.slot.endTime
        : null;

    fetch(`/api/book/${encodeURIComponent(settings.slug)}/slots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        mode: "single",
        serviceId: activeCartItem.serviceId,
        subServiceId: activeCartItem.subServiceIds[0] || null,
        therapistId: activeCartItem.staffId,
        dateInput: activeCartItem.dateInput,
        durationOverrideMinutes: durationOverride,
        excludeWindows: sameDayOtherSlots,
        preferredAfterTime,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (controller.signal.aborted) return;
        setSlots(res.slots || []);
        setSlotsReason(res.reason || null);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        setSlots([]);
        setSlotsReason("خطا در دریافت ساعت‌های خالی.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSlotsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    bookingMode,
    step,
    isMultiChainView,
    settings.slug,
    activeSlotIdx,
    activeCartItem?.serviceId,
    activeCartItem?.staffId,
    activeCartItem?.dateInput,
    activeCartItem?.subServiceIds.join(","),
  ]);

  const suggestedSlots = React.useMemo(
    () => slots.filter((s) => s.isSuggestedConsecutive),
    [slots]
  );
  const morningSlots = React.useMemo(
    () => slots.filter((s) => Number(s.startTime.split(":")[0]) < 13),
    [slots]
  );
  const afternoonSlots = React.useMemo(
    () => slots.filter((s) => Number(s.startTime.split(":")[0]) >= 13),
    [slots]
  );

  function handleSelectChainedPackage(pkg: ChainedBookingPackage) {
    abortActiveSearch();
    setCart((prev) =>
      prev.map((it) => {
        const leg = pkg.legs.find((l) => l.serviceId === it.serviceId);
        if (!leg) return it;
        return {
          ...it,
          dateInput: chainDate,
          slot: {
            startTime: leg.startTime,
            endTime: leg.endTime,
            therapistId: leg.therapistId,
            therapistName: leg.therapistName,
            spaceId: leg.spaceId,
          },
        };
      })
    );
    setStep(4);
  }

  function handleSelectServiceHeader(srv: PublicBookingService) {
    if (srv.subServices.length > 1) {
      setExpandedServiceId((prev) => (prev === srv.id ? "" : srv.id));
      return;
    }

    const singleSubIds =
      srv.subServices.length === 1 ? [srv.subServices[0].id] : [];
    const defaultStaffId = getDefaultStaffIdForService(srv.id);

    if (!effectiveAllowMultiService) {
      const nextCart: CartServiceItem[] = [
        {
          serviceId: srv.id,
          subServiceIds: singleSubIds,
          staffId: defaultStaffId,
          dateInput: "",
          slot: null,
        },
      ];
      setCart(nextCart);
      goNextAfterServices(nextCart);
      return;
    }

    setCart((prev) => {
      const exists = prev.some((it) => it.serviceId === srv.id);
      if (exists) return prev.filter((it) => it.serviceId !== srv.id);
      return [
        ...prev,
        {
          serviceId: srv.id,
          subServiceIds: singleSubIds,
          staffId: defaultStaffId,
          dateInput: "",
          slot: null,
        },
      ];
    });
  }

  function handleToggleSubService(srv: PublicBookingService, subId: string) {
    const defaultStaffId = getDefaultStaffIdForService(srv.id);

    if (!effectiveAllowMultiService && !effectiveAllowMultiSubService) {
      const nextCart: CartServiceItem[] = [
        {
          serviceId: srv.id,
          subServiceIds: [subId],
          staffId: defaultStaffId,
          dateInput: "",
          slot: null,
        },
      ];
      setCart(nextCart);
      goNextAfterServices(nextCart);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((it) => it.serviceId === srv.id);
      if (!existing) {
        const nextItem: CartServiceItem = {
          serviceId: srv.id,
          subServiceIds: [subId],
          staffId: defaultStaffId,
          dateInput: "",
          slot: null,
        };
        return effectiveAllowMultiService ? [...prev, nextItem] : [nextItem];
      }

      const hasSub = existing.subServiceIds.includes(subId);
      let nextSubIds: string[];
      if (effectiveAllowMultiSubService) {
        nextSubIds = hasSub
          ? existing.subServiceIds.filter((id) => id !== subId)
          : [...existing.subServiceIds, subId];
      } else {
        nextSubIds = hasSub ? [] : [subId];
      }

      if (nextSubIds.length === 0) {
        return prev.filter((it) => it.serviceId !== srv.id);
      }

      return prev.map((it) =>
        it.serviceId === srv.id
          ? { ...it, subServiceIds: nextSubIds, slot: null }
          : it
      );
    });
  }

  function handlePickSlot(slot: PublicSlotOption) {
    abortActiveSearch();
    const updated = cart.map((it, idx) =>
      idx === activeSlotIdx ? { ...it, slot } : it
    );
    setCart(updated);

    const nextUnscheduledIdx = updated.findIndex(
      (it, idx) => idx > activeSlotIdx && !it.slot
    );
    if (nextUnscheduledIdx !== -1) {
      const chosenDate = updated[activeSlotIdx].dateInput;
      setCart((prev) =>
        prev.map((it, idx) =>
          idx === nextUnscheduledIdx ? { ...it, dateInput: chosenDate } : it
        )
      );
      setActiveSlotIdx(nextUnscheduledIdx);
      return;
    }

    const anyRemaining = updated.findIndex((it) => !it.slot);
    if (anyRemaining !== -1) {
      setActiveSlotIdx(anyRemaining);
      return;
    }

    setStep(4);
  }

  async function handleSendOtp() {
    const cleanPhone = normalizeIranPhone(phone);
    if (!isValidIranPhone(cleanPhone)) {
      toastManager.add({
        type: "error",
        title: "شماره نامعتبر",
        description: "لطفاً شماره موبایل معتبر وارد کنید.",
      });
      return;
    }
    setOtpSending(true);
    const res = await sendBookingOtpAction({
      slug: settings.slug,
      phone: cleanPhone,
    });
    setOtpSending(false);

    if (!res.success) {
      toastManager.add({
        type: "error",
        title: "خطا در ارسال کد",
        description: res.error || "ارسال پیامک کد تایید ناموفق بود.",
      });
      return;
    }

    setOtpSent(true);
    toastManager.add({
      type: "success",
      title: "کد تایید ارسال شد",
      description: `کد تایید به شماره ${cleanPhone} پیامک شد.`,
    });
  }

  function validateClientForm(): boolean {
    if (fullName.trim().length < 3) {
      toastManager.add({
        type: "error",
        title: "نام و نام خانوادگی",
        description: "وارد کردن نام و نام خانوادگی الزامی است.",
      });
      return false;
    }
    const cleanPhone = normalizeIranPhone(phone);
    if (!isValidIranPhone(cleanPhone)) {
      toastManager.add({
        type: "error",
        title: "شماره تماس",
        description: "شماره موبایل وارد شده معتبر نیست.",
      });
      return false;
    }
    if (settings.requireOtp && !otpCode.trim()) {
      toastManager.add({
        type: "error",
        title: "کد تایید پیامکی",
        description: "لطفاً کد تایید ارسال‌شده را وارد کنید.",
      });
      return false;
    }
    if (settings.genderFieldMode === "REQUIRED" && gender === "NONE") {
      toastManager.add({
        type: "error",
        title: "جنسیت",
        description: "انتخاب جنسیت الزامی است.",
      });
      return false;
    }
    if (settings.birthDateFieldMode === "REQUIRED" && !birthDate.trim()) {
      toastManager.add({
        type: "error",
        title: "تاریخ تولد",
        description: "وارد کردن تاریخ تولد الزامی است.",
      });
      return false;
    }
    if (settings.nationalIdFieldMode === "REQUIRED" && !normalizedNationalId) {
      toastManager.add({
        type: "error",
        title: "کد ملی",
        description: "وارد کردن کد ملی الزامی است.",
      });
      return false;
    }
    if (isNationalIdInvalid) {
      toastManager.add({
        type: "error",
        title: "کد ملی نامعتبر",
        description: "کد ملی وارد شده معتبر نیست.",
      });
      return false;
    }
    return true;
  }

  async function finalizeSecretaryRequest() {
    setIsSubmitting(true);
    const res = await submitSecretaryBookingRequestAction({
      slug: settings.slug,
      items: cart.map((it) => {
        const srv = serviceMap.get(it.serviceId);
        const m = getCartItemMetrics(it);
        const st = it.staffId !== "ANY" ? staffMap.get(it.staffId) : null;
        return {
          serviceId: it.serviceId,
          serviceTitle: srv?.title || "خدمت",
          subServiceIds: it.subServiceIds,
          subServiceTitles: m.subTitles,
          staffId: it.staffId,
          staffName: st?.fullName || null,
        };
      }),
      preferredDates: secretaryDates,
      fullName: fullName.trim(),
      phone,
      otpCode: settings.requireOtp ? otpCode : undefined,
      gender: gender !== "NONE" ? gender : undefined,
      birthDate: birthDate.trim() || undefined,
      nationalId: normalizedNationalId || undefined,
      notes: notes.trim() || undefined,
    });
    setIsSubmitting(false);

    if (!res.success) {
      toastManager.add({
        type: "error",
        title: "خطا در ثبت درخواست",
        description: res.error || "ثبت درخواست با خطا مواجه شد.",
      });
      return;
    }

    setSecretaryReceiptDone(true);
    setStep(6);
  }

  async function finalizeBooking(paymentTrackingCode?: string) {
    if (cart.length === 0 || cart.some((it) => !it.slot)) return;
    setIsSubmitting(true);

    const res = await submitOnlineBookingAction({
      slug: settings.slug,
      items: cart.map((it) => {
        const metrics = getCartItemMetrics(it);
        return {
          serviceId: it.serviceId,
          subServiceIds: it.subServiceIds,
          therapistId: it.slot?.therapistId || it.staffId,
          spaceId: it.slot?.spaceId || null,
          dateInput: it.dateInput,
          startTime: it.slot!.startTime,
          durationOverrideMinutes:
            it.subServiceIds.length > 1 ? metrics.duration : null,
        };
      }),
      fullName: fullName.trim(),
      phone,
      otpCode: settings.requireOtp ? otpCode : undefined,
      gender: gender !== "NONE" ? gender : undefined,
      birthDate: birthDate.trim() || undefined,
      nationalId: normalizedNationalId || undefined,
      notes: notes.trim() || undefined,
      paymentTrackingCode,
    });

    setIsSubmitting(false);

    if (!res.success || !res.bookingSummary) {
      toastManager.add({
        type: "error",
        title: "خطا در ثبت نوبت",
        description: res.error || "ثبت نوبت با خطا مواجه شد.",
      });
      return;
    }

    setReceipt(res.bookingSummary);
    setStep(6);
  }

  function handleContinueFromClientForm(e: React.FormEvent) {
    e.preventDefault();
    if (!validateClientForm()) return;

    if (bookingMode === "secretary") {
      void finalizeSecretaryRequest();
      return;
    }

    if (needsPaymentStep) {
      setStep(5);
    } else {
      void finalizeBooking();
    }
  }

  function resetAll() {
    abortActiveSearch();
    setSelectedEntryMode(null);
    setBookingMode(null);
    setStep(1);
    setCart([]);
    setSecretaryDates([]);
    setActiveSlotIdx(0);
    setChainDate("");
    setReceipt(null);
    setSecretaryReceiptDone(false);
  }

  const fullAddressText = [clinic.province, clinic.city, clinic.address]
    .filter(Boolean)
    .join("، ");

  const mapQuery = encodeURIComponent(
    fullAddressText ? `${clinic.name} ${fullAddressText}` : clinic.name
  );
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  const neshanMapsUrl = `https://neshan.org/maps/search/${mapQuery}`;

  const hasContactInfo = Boolean(
    clinic.landlinePhone ||
      clinic.secondaryPhone ||
      fullAddressText ||
      clinic.instagram ||
      clinic.website
  );

  const totalSteps = needsPaymentStep ? 5 : 4;
  const progressPercent = Math.min(100, Math.round((step / totalSteps) * 100));
  const isDark = mounted && resolvedTheme === "dark";

  const selectedCalendarDate = isMultiChainView
    ? chainDate
    : activeCartItem?.dateInput || "";

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-background text-foreground transition-colors duration-200"
    >
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-5 pb-12 sm:py-8">
        {/* هدر کلینیک */}
        <header className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-muted/40">
              {clinic.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={clinic.logoUrl}
                  alt={clinic.name}
                  className="size-full object-contain p-1.5"
                />
              ) : (
                <Building2 className="size-6 text-primary" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                {clinic.name}
              </h1>
              <p className="text-xs text-muted-foreground">
                سامانه نوبت‌دهی آنلاین
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-10 shrink-0 rounded-xl"
            aria-label={isDark ? "تغییر به حالت روشن" : "تغییر به حالت تیره"}
            onClick={() => setTheme(isDark ? "light" : "dark")}
          >
            {mounted ? (
              isDark ? (
                <Sun className="size-4 text-amber-400" />
              ) : (
                <Moon className="size-4 text-muted-foreground" />
              )
            ) : (
              <Sun className="size-4 opacity-0" />
            )}
          </Button>
        </header>

        {settings.welcomeMessage && step < 6 && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs leading-relaxed text-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>{settings.welcomeMessage}</span>
          </div>
        )}

        {/* صفحه ورودی: کارت‌های رادیویی بدون انتخاب پیش‌فرض + دکمه ادامه */}
        {bookingMode === null && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6">
            <div className="space-y-1 text-center">
              <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                روش رزرو نوبت خود را انتخاب کنید
              </h2>
              <p className="text-xs text-muted-foreground">
                یکی از دو روش زیر را انتخاب کرده و سپس دکمه «ادامه» را بزنید
              </p>
            </div>

            <div
              role="radiogroup"
              aria-label="روش رزرو نوبت"
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            >
              {/* گزینه ۱: منشی برایم نوبت رزرو کند */}
              <button
                type="button"
                role="radio"
                aria-checked={selectedEntryMode === "secretary"}
                onClick={() => setSelectedEntryMode("secretary")}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-2xl border-2 p-5 text-start transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  selectedEntryMode === "secretary"
                    ? "border-primary bg-primary/8 ring-1 ring-primary/20"
                    : "border-border/80 bg-background hover:border-primary/40"
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex size-11 items-center justify-center rounded-xl transition-colors",
                        selectedEntryMode === "secretary"
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary/12 text-primary"
                      )}
                    >
                      <Headphones className="size-5" />
                    </span>

                    {/* دایره رادیویی */}
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border-2 transition-colors",
                        selectedEntryMode === "secretary"
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/40 bg-transparent"
                      )}
                    >
                      {selectedEntryMode === "secretary" && (
                        <span className="size-2 rounded-full bg-primary-foreground" />
                      )}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-foreground sm:text-base">
                      منشی برایم نوبت رزرو کند
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      خدمات و روزهای پیشنهادی خود (صبح / عصر) را ثبت کنید تا پذیرش کلینیک بهترین زمان را برایتان هماهنگ کند.
                    </p>
                  </div>
                </div>

                <Badge variant="secondary" className="w-fit text-[10px]">
                  هماهنگی با پذیرش
                </Badge>
              </button>

              {/* گزینه ۲: آنلاین نوبت رزرو می‌کنم */}
              <button
                type="button"
                role="radio"
                aria-checked={selectedEntryMode === "online"}
                onClick={() => setSelectedEntryMode("online")}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-2xl border-2 p-5 text-start transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  selectedEntryMode === "online"
                    ? "border-primary bg-primary/8 ring-1 ring-primary/20"
                    : "border-border/80 bg-background hover:border-primary/40"
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex size-11 items-center justify-center rounded-xl transition-colors",
                        selectedEntryMode === "online"
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary/12 text-primary"
                      )}
                    >
                      <CalendarCheck2 className="size-5" />
                    </span>

                    {/* دایره رادیویی */}
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border-2 transition-colors",
                        selectedEntryMode === "online"
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/40 bg-transparent"
                      )}
                    >
                      {selectedEntryMode === "online" && (
                        <span className="size-2 rounded-full bg-primary-foreground" />
                      )}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-foreground sm:text-base">
                      آنلاین نوبت رزرو می‌کنم
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      ساعت‌های خالی تقویم کلینیک را به‌صورت لحظه‌ای ببینید و نوبت دقیق خود را همین الان رزرو کنید.
                    </p>
                  </div>
                </div>

                <Badge variant="secondary" className="w-fit text-[10px]">
                  رزرو مستقیم و لحظه‌ای
                </Badge>
              </button>
            </div>

            <Button
              type="button"
              disabled={selectedEntryMode === null}
              onClick={() => {
                if (!selectedEntryMode) return;
                setBookingMode(selectedEntryMode);
                setStep(1);
              }}
              className="h-11 w-full gap-2 rounded-xl text-sm font-bold"
            >
              ادامه
              <ArrowLeft className="size-4" />
            </Button>
          </section>
        )}

        {/* نوار پیشرفت مراحل */}
        {bookingMode !== null && step < 6 && (
          <div className="space-y-2.5 rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-primary">
                مرحله {step.toLocaleString("fa-IR")} از{" "}
                {totalSteps.toLocaleString("fa-IR")}
              </span>
              <span className="font-medium text-muted-foreground">
                {step === 1 && "انتخاب خدمات"}
                {step === 2 && "انتخاب متخصص / پرسنل"}
                {step === 3 &&
                  (bookingMode === "secretary"
                    ? "انتخاب روزها و شیفت‌های پیشنهادی"
                    : "انتخاب تاریخ و ساعت")}
                {step === 4 && "توضیحات و اطلاعات مراجع"}
                {step === 5 && "پرداخت بیعانه / هزینه"}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* مرحله ۱: انتخاب خدمات */}
        {bookingMode !== null && step === 1 && (
          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Stethoscope className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {effectiveAllowMultiService
                    ? "خدمات مورد نظر خود را انتخاب کنید"
                    : "خدمت مورد نظر خود را انتخاب کنید"}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {effectiveAllowMultiService
                    ? "می‌توانید چند خدمت و زیرسرویس را هم‌زمان انتخاب کنید"
                    : effectiveAllowMultiSubService
                    ? "می‌توانید چند زیرسرویس را هم‌زمان انتخاب کنید"
                    : "برای شروع رزرو، خدمت مورد نظر را انتخاب کنید"}
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="جستجوی خدمت..."
                className="h-11 rounded-xl ps-9"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
              />
            </div>

            <div className="space-y-2.5">
              {filteredServices.length === 0 ? (
                <div className="rounded-xl border border-dashed py-10 text-center text-xs text-muted-foreground">
                  خدمتی با این عنوان یافت نشد.
                </div>
              ) : (
                filteredServices.map((srv) => {
                  const inCart = cart.find((it) => it.serviceId === srv.id);
                  const isExpanded =
                    expandedServiceId === srv.id || Boolean(inCart);

                  return (
                    <div
                      key={srv.id}
                      className={cn(
                        "rounded-xl border transition-all duration-150",
                        inCart
                          ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                          : "border-border/80 bg-background/50 hover:border-primary/40"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectServiceHeader(srv)}
                        className="flex min-h-[56px] w-full items-center justify-between gap-3 p-3.5 text-start"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-foreground">
                              {srv.title}
                            </span>
                            {inCart && (
                              <Badge className="text-[10px]">
                                انتخاب‌شده
                                {inCart.subServiceIds.length > 1
                                  ? ` (${inCart.subServiceIds.length.toLocaleString(
                                      "fa-IR"
                                    )} مورد)`
                                  : ""}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="size-3.5" />
                              {srv.durationMinutes.toLocaleString("fa-IR")} دقیقه
                            </span>
                            {srv.subServices.length > 1 && (
                              <Badge variant="secondary" className="text-[10px]">
                                {srv.subServices.length.toLocaleString("fa-IR")} زیرخدمت
                              </Badge>
                            )}
                          </div>
                        </div>
                        <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
                      </button>

                      {isExpanded && srv.subServices.length > 1 && (
                        <div className="space-y-2 border-t border-border/70 px-3.5 py-3">
                          <div className="text-[11px] font-semibold text-muted-foreground">
                            {effectiveAllowMultiSubService
                              ? "زیرخدمت‌های مورد نظر را انتخاب کنید (امکان انتخاب چند مورد):"
                              : "زیرخدمت مورد نظر را انتخاب کنید:"}
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {srv.subServices.map((sub) => {
                              const checked = Boolean(
                                inCart?.subServiceIds.includes(sub.id)
                              );
                              const subDuration =
                                sub.durationMinutes ?? srv.durationMinutes;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() =>
                                    handleToggleSubService(srv, sub.id)
                                  }
                                  className={cn(
                                    "flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                                    checked
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border/80 bg-card hover:border-primary/50"
                                  )}
                                >
                                  <div className="flex items-center gap-2 text-start">
                                    <span
                                      className={cn(
                                        "flex size-4 shrink-0 items-center justify-center rounded border",
                                        checked
                                          ? "border-primary-foreground bg-primary-foreground text-primary"
                                          : "border-muted-foreground/40"
                                      )}
                                    >
                                      {checked && <Check className="size-3" />}
                                    </span>
                                    <div>
                                      <div className="font-medium">
                                        {sub.title}
                                      </div>
                                      <div className="text-[10px] opacity-80 tabular-nums">
                                        {subDuration.toLocaleString("fa-IR")}{" "}
                                        دقیقه
                                      </div>
                                    </div>
                                  </div>
                                  {sub.price > 0 && (
                                    <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                                      {sub.price.toLocaleString("fa-IR")}
                                      <TomanIcon className="size-3.5" />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {cart.length > 0 && (
              <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5 text-xs">
                  <div className="font-bold text-foreground">
                    {cartSummary.count.toLocaleString("fa-IR")} خدمت انتخاب‌شده —{" "}
                    <span className="text-primary tabular-nums">
                      مجموع {cartSummary.totalDuration.toLocaleString("fa-IR")}{" "}
                      دقیقه
                    </span>
                  </div>
                  {cartSummary.totalPrice > 0 && (
                    <div className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                      مبلغ کل خدمات: {cartSummary.totalPrice.toLocaleString("fa-IR")}
                      <TomanIcon className="size-3.5" />
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  className="h-11 gap-2 rounded-xl px-5 text-xs font-bold"
                  onClick={() => goNextAfterServices(cart)}
                >
                  {shouldSkipStaffStep
                    ? "ادامه و انتخاب تاریخ"
                    : "ادامه و انتخاب پرسنل"}
                  <ArrowLeft className="size-4" />
                </Button>
              </div>
            )}

            <div className="border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={resetAll}
              >
                <ArrowRight className="size-4" />
                بازگشت به انتخاب روش رزرو
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۲: انتخاب پرسنل */}
        {bookingMode !== null && step === 2 && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Users className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  انتخاب متخصص / پرسنل
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {cart.length > 1
                    ? "برای هر خدمت، متخصص مورد نظر خود را مشخص کنید"
                    : "متخصص مورد نظر خود را انتخاب کنید"}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {cart.map((item, idx) => {
                const srv = serviceMap.get(item.serviceId);
                const eligible = getEligibleStaffForService(item.serviceId);
                const hasSingleStaff = eligible.length === 1;

                return (
                  <div
                    key={item.serviceId}
                    className="space-y-2.5 rounded-xl border border-border/80 bg-muted/20 p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <strong className="text-foreground">
                        {cart.length > 1
                          ? `${(idx + 1).toLocaleString("fa-IR")}. `
                          : ""}
                        {srv?.title}
                      </strong>
                      <span className="text-muted-foreground tabular-nums">
                        {getCartItemMetrics(item).duration.toLocaleString("fa-IR")}{" "}
                        دقیقه
                      </span>
                    </div>

                    <div className="space-y-2">
                      {!hasSingleStaff && (
                        <button
                          type="button"
                          onClick={() => {
                            setCart((prev) =>
                              prev.map((c, i) =>
                                i === idx
                                  ? { ...c, staffId: "ANY", slot: null, dateInput: "" }
                                  : c
                              )
                            );
                            if (cart.length === 1) {
                              setActiveSlotIdx(0);
                              setChainDate("");
                              setViewMonth({
                                jy: todayJalali.jy,
                                jm: todayJalali.jm,
                              });
                              setStep(3);
                            }
                          }}
                          className={cn(
                            "flex min-h-[54px] w-full items-center justify-between rounded-xl border p-3 text-start transition-all",
                            item.staffId === "ANY"
                              ? "border-primary bg-primary/8 ring-1 ring-primary/20"
                              : "border-border/80 bg-card hover:border-primary/40"
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                              <Sparkles className="size-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-foreground">
                                اولین نوبت آزاد (فرقی ندارد)
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                سریع‌ترین زمان خالی این خدمت
                              </div>
                            </div>
                          </div>
                          {item.staffId === "ANY" && (
                            <Check className="size-4 text-primary" />
                          )}
                        </button>
                      )}

                      {eligible.map((st) => {
                        const depositBadge = getStaffDepositBadge(st.id);
                        const active =
                          item.staffId === st.id || hasSingleStaff;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              setCart((prev) =>
                                prev.map((c, i) =>
                                  i === idx
                                    ? { ...c, staffId: st.id, slot: null, dateInput: "" }
                                    : c
                                )
                              );
                              if (cart.length === 1) {
                                setActiveSlotIdx(0);
                                setChainDate("");
                                setViewMonth({
                                  jy: todayJalali.jy,
                                  jm: todayJalali.jm,
                                });
                                setStep(3);
                              }
                            }}
                            className={cn(
                              "flex min-h-[54px] w-full items-center justify-between rounded-xl border p-3 text-start transition-all",
                              active
                                ? "border-primary bg-primary/8 ring-1 ring-primary/20"
                                : "border-border/80 bg-card hover:border-primary/40"
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                <User className="size-4" />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-foreground">
                                    {st.fullName}
                                  </span>
                                  {depositBadge && (
                                    <Badge
                                      variant="secondary"
                                      className="text-[10px]"
                                    >
                                      {depositBadge}
                                    </Badge>
                                  )}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                  {st.specialty || st.jobTitle}
                                </div>
                              </div>
                            </div>
                            {active && <Check className="size-4 text-primary" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(1)}
              >
                <ArrowRight className="size-4" />
                بازگشت به انتخاب خدمات
              </Button>

              <Button
                type="button"
                className="h-11 w-full gap-2 rounded-xl text-xs font-bold sm:w-auto sm:px-6"
                onClick={() => {
                  setActiveSlotIdx(0);
                  setMultiTimeMode("chain");
                  setChainDate("");
                  setCart((prev) =>
                    prev.map((it) => ({ ...it, dateInput: "", slot: null }))
                  );
                  setViewMonth({ jy: todayJalali.jy, jm: todayJalali.jm });
                  setStep(3);
                }}
              >
                {bookingMode === "secretary"
                  ? "ادامه و انتخاب روزهای پیشنهادی"
                  : "ادامه و انتخاب تاریخ و ساعت"}
                <ArrowLeft className="size-4" />
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۳ (حالت منشی): انتخاب چند تاریخ + شیفت صبح/عصر/شب */}
        {bookingMode === "secretary" && step === 3 && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                  <CalendarDays className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    روزها و شیفت‌های پیشنهادی خود را انتخاب کنید
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    می‌توانید تا{" "}
                    {settings.maxSecretaryRequestDates.toLocaleString("fa-IR")}{" "}
                    تاریخ کاری کلینیک را انتخاب و شیفت مناسب هر روز را مشخص کنید
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="shrink-0 text-xs tabular-nums">
                {secretaryDates.length.toLocaleString("fa-IR")} /{" "}
                {settings.maxSecretaryRequestDates.toLocaleString("fa-IR")}
              </Badge>
            </div>

            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="size-9 rounded-lg"
                  disabled={!canGoPrevMonth}
                  onClick={handlePrevMonth}
                  aria-label="ماه قبل"
                >
                  <ChevronRight className="size-4" />
                </Button>

                <div className="text-sm font-bold text-foreground">
                  {PERSIAN_MONTHS[viewMonth.jm]}{" "}
                  {viewMonth.jy.toLocaleString("fa-IR", { useGrouping: false })}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="size-9 rounded-lg"
                  disabled={!canGoNextMonth}
                  onClick={handleNextMonth}
                  aria-label="ماه بعد"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
                {PERSIAN_WEEKDAYS_SHORT.map((day, idx) => (
                  <div
                    key={day}
                    className={cn("py-1", idx === 6 && "text-destructive")}
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  if (cell.empty) {
                    return <div key={cell.key} className="h-10" />;
                  }

                  const dayInfo = workingDaysByJalali[cell.jalaliKey];
                  const isHoliday = Boolean(dayInfo?.isClinicHoliday);
                  const disabled = cell.isPast || isHoliday;
                  const isSelected = secretaryDates.some(
                    (d) => d.jalaliDate === cell.jalaliKey
                  );

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={disabled}
                      title={
                        isHoliday
                          ? dayInfo?.holidayNote || "تعطیل کلینیک"
                          : undefined
                      }
                      onClick={() => handleToggleSecretaryDate(cell.jalaliKey)}
                      className={cn(
                        "relative flex h-10 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-all duration-150",
                        disabled
                          ? "cursor-not-allowed border-transparent bg-transparent text-muted-foreground/35 line-through"
                          : isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : cell.isFriday
                          ? "border-destructive/25 bg-destructive/5 text-destructive hover:border-destructive/50"
                          : "border-border/70 bg-card hover:border-primary/50"
                      )}
                    >
                      <span>{cell.dayNum.toLocaleString("fa-IR")}</span>
                      {cell.isToday && !isSelected && (
                        <span className="absolute bottom-1 size-1 rounded-full bg-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {secretaryDates.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-muted/20 p-5 text-center text-xs text-muted-foreground">
                روی تاریخ‌های دلخواه در تقویم بالا کلیک کنید تا شیفت (صبح / عصر) آن‌ها را مشخص کنید.
              </div>
            ) : (
              <div className="space-y-2.5">
                {secretaryDates.map((item) => {
                  const availShifts = getAvailableShiftsForDate(
                    item.jalaliDate
                  );
                  return (
                    <div
                      key={item.jalaliDate}
                      className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-background p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-foreground">
                          {item.jalaliDate}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="text-destructive sm:hidden"
                          onClick={() =>
                            handleToggleSecretaryDate(item.jalaliDate)
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {availShifts.map((sh) => {
                          const active = item.shifts.includes(sh);
                          return (
                            <button
                              key={sh}
                              type="button"
                              onClick={() =>
                                handleToggleSecretaryShift(item.jalaliDate, sh)
                              }
                              className={cn(
                                "h-8 rounded-lg border px-3 text-xs font-semibold transition-colors",
                                active
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border/80 bg-card text-muted-foreground hover:border-primary/50"
                              )}
                            >
                              {SHIFT_META[sh]}
                            </button>
                          );
                        })}

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="hidden text-destructive sm:inline-flex"
                          onClick={() =>
                            handleToggleSecretaryDate(item.jalaliDate)
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(shouldSkipStaffStep ? 1 : 2)}
              >
                <ArrowRight className="size-4" />
                {shouldSkipStaffStep
                  ? "بازگشت به انتخاب خدمات"
                  : "بازگشت به انتخاب پرسنل"}
              </Button>

              <Button
                type="button"
                disabled={secretaryDates.length === 0}
                className="h-11 w-full gap-2 rounded-xl text-xs font-bold sm:w-auto sm:px-6"
                onClick={() => setStep(4)}
              >
                ادامه و تکمیل اطلاعات
                <ArrowLeft className="size-4" />
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۳ (حالت آنلاین): انتخاب تاریخ و ساعت */}
        {bookingMode === "online" && step === 3 && activeCartItem && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <CalendarDays className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  انتخاب تاریخ و ساعت
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  ابتدا روز مورد نظر خود را روی تقویم لمس کنید تا نوبت‌های قابل رزرو بررسی شوند
                </p>
              </div>
            </div>

            {cart.length > 1 && (
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border/80 bg-muted/30 p-1">
                <button
                  type="button"
                  onClick={() => {
                    abortActiveSearch();
                    setMultiTimeMode("chain");
                  }}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all",
                    multiTimeMode === "chain"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Sparkles className="size-3.5" />
                  پیشنهاد هوشمند یکجا
                </button>
                <button
                  type="button"
                  onClick={() => {
                    abortActiveSearch();
                    setMultiTimeMode("manual");
                  }}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all",
                    multiTimeMode === "manual"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <CalendarDays className="size-3.5" />
                  انتخاب دستی جداگانه
                </button>
              </div>
            )}

            {cart.length > 1 && multiTimeMode === "manual" && (
              <div className="flex flex-wrap gap-2">
                {cart.map((it, idx) => {
                  const srv = serviceMap.get(it.serviceId);
                  const isActive = idx === activeSlotIdx;
                  return (
                    <button
                      key={it.serviceId}
                      type="button"
                      onClick={() => {
                        abortActiveSearch();
                        setActiveSlotIdx(idx);
                      }}
                      className={cn(
                        "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : it.slot
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-muted/30 text-muted-foreground"
                      )}
                    >
                      {it.slot && <Check className="size-3.5" />}
                      <span>{srv?.title}</span>
                      {it.slot && (
                        <span className="font-mono text-[11px] opacity-90">
                          ({it.slot.startTime})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="size-9 rounded-lg"
                  disabled={!canGoPrevMonth}
                  onClick={handlePrevMonth}
                  aria-label="ماه قبل"
                >
                  <ChevronRight className="size-4" />
                </Button>

                <div className="text-sm font-bold text-foreground">
                  {PERSIAN_MONTHS[viewMonth.jm]}{" "}
                  {viewMonth.jy.toLocaleString("fa-IR", { useGrouping: false })}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="size-9 rounded-lg"
                  disabled={!canGoNextMonth}
                  onClick={handleNextMonth}
                  aria-label="ماه بعد"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
                {PERSIAN_WEEKDAYS_SHORT.map((day, idx) => (
                  <div
                    key={day}
                    className={cn("py-1", idx === 6 && "text-destructive")}
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  if (cell.empty) {
                    return <div key={cell.key} className="h-10" />;
                  }

                  const active = selectedCalendarDate === cell.jalaliKey;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={cell.isPast}
                      onClick={() => jumpToDate(cell.jalaliKey)}
                      className={cn(
                        "relative flex h-10 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-all duration-150",
                        cell.isPast
                          ? "cursor-not-allowed border-transparent bg-transparent text-muted-foreground/35"
                          : active
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : cell.isFriday
                          ? "border-destructive/25 bg-destructive/5 text-destructive hover:border-destructive/50"
                          : "border-border/70 bg-card hover:border-primary/50"
                      )}
                    >
                      <span>{cell.dayNum.toLocaleString("fa-IR")}</span>
                      {cell.isToday && !active && (
                        <span className="absolute bottom-1 size-1 rounded-full bg-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {!selectedCalendarDate ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-6 text-center text-xs text-muted-foreground">
                <CalendarDays className="size-6 text-primary" />
                <p className="font-medium text-foreground">
                  لطفاً ابتدا تاریخ مورد نظر خود را از تقویم بالا انتخاب کنید
                </p>
                <p className="text-[11px]">
                  پس از انتخاب روز، سیستم نوبت‌های قابل رزرو را برای شما جستجو می‌کند.
                </p>
              </div>
            ) : isMultiChainView ? (
              <div className="space-y-3">
                {chainLoading ? (
                  <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-5 text-center">
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-primary">
                      <Loader2 className="size-4 animate-spin" />
                      <span>در حال پیدا کردن نوبت‌های قابل رزرو...</span>
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-20 w-full rounded-xl" />
                      <Skeleton className="h-20 w-full rounded-xl" />
                    </div>
                  </div>
                ) : chainPackages.length > 0 ? (
                  <div className="space-y-2.5">
                    {chainPackages.map((pkg, idx) => (
                      <div
                        key={pkg.id}
                        className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-3.5 transition-colors hover:border-primary/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-primary tabular-nums">
                              {pkg.startTime} تا {pkg.endTime}
                            </span>
                            {pkg.totalGapMinutes === 0 && (
                              <Badge className="text-[10px]">
                                پیوسته بدون معطلی
                              </Badge>
                            )}
                            {pkg.hasMergedLegs && (
                              <Badge variant="secondary" className="text-[10px]">
                                ادغام‌شده هم‌پرسنل
                              </Badge>
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            پیشنهاد {(idx + 1).toLocaleString("fa-IR")}
                          </span>
                        </div>

                        <div className="space-y-1.5 border-t border-border/60 pt-2.5 text-xs">
                          {pkg.legs.map((leg) => (
                            <div
                              key={leg.serviceId}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span className="font-medium text-foreground">
                                {serviceMap.get(leg.serviceId)?.title}
                                {leg.therapistName ? (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    ({leg.therapistName})
                                  </span>
                                ) : null}
                              </span>
                              <span className="font-mono text-muted-foreground tabular-nums">
                                {leg.startTime} تا {leg.endTime}
                              </span>
                            </div>
                          ))}
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          className="h-10 w-full rounded-xl text-xs font-bold"
                          onClick={() => handleSelectChainedPackage(pkg)}
                        >
                          <Check className="ml-1.5 size-4" />
                          انتخاب این بسته زمانی
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4 text-xs">
                    <div className="flex items-start gap-2 leading-relaxed text-foreground">
                      <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>
                        {chainReason ||
                          "در این تاریخ امکان انجام هم‌زمان همه خدمات وجود ندارد."}
                      </span>
                    </div>

                    {chainAltDays.length > 0 && (
                      <div className="space-y-2">
                        <div className="font-bold text-primary">
                          نزدیک‌ترین روزهای آزاد برای کل خدمات شما:
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {chainAltDays.map((alt) => (
                            <button
                              key={alt.jalaliDate}
                              type="button"
                              onClick={() => jumpToDate(alt.jalaliDate)}
                              className="flex flex-col items-start gap-1 rounded-xl border border-primary/30 bg-card p-3 text-start transition-colors hover:border-primary hover:bg-primary/5"
                            >
                              <span className="font-bold text-foreground">
                                {alt.weekdayName} {alt.jalaliDate}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                شروع از{" "}
                                <strong className="font-mono text-primary">
                                  {alt.firstStartTime}
                                </strong>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {slotsLoading ? (
                  <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-5 text-center">
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-primary">
                      <Loader2 className="size-4 animate-spin" />
                      <span>در حال پیدا کردن نوبت‌های قابل رزرو...</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <Skeleton key={i} className="h-11 rounded-xl" />
                      ))}
                    </div>
                  </div>
                ) : slots.length === 0 ? (
                  <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-center text-xs leading-relaxed text-muted-foreground">
                    {slotsReason ||
                      "در این تاریخ زمان خالی یافت نشد. لطفاً روز دیگری را انتخاب کنید."}
                  </div>
                ) : (
                  <>
                    {suggestedSlots.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                          <Sparkles className="size-3.5" />
                          پیشنهاد پیوسته (متناسب با نوبت قبلی شما)
                        </div>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {suggestedSlots.map((slot) => (
                            <button
                              key={`sug-${slot.startTime}-${slot.therapistId}`}
                              type="button"
                              onClick={() => handlePickSlot(slot)}
                              className="flex h-11 items-center justify-center rounded-xl border border-primary bg-primary/10 font-mono text-sm font-bold text-primary tabular-nums transition-all hover:bg-primary hover:text-primary-foreground"
                            >
                              {slot.startTime}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {morningSlots.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-muted-foreground">
                          نوبت صبح
                        </div>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {morningSlots.map((slot) => {
                            const active =
                              activeCartItem.slot?.startTime === slot.startTime;
                            return (
                              <button
                                key={`${slot.startTime}-${slot.therapistId}`}
                                type="button"
                                onClick={() => handlePickSlot(slot)}
                                className={cn(
                                  "flex h-11 items-center justify-center rounded-xl border font-mono text-sm font-semibold tabular-nums transition-all duration-150",
                                  active
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border/80 bg-background hover:border-primary hover:bg-primary/5"
                                )}
                              >
                                {slot.startTime}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {afternoonSlots.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-muted-foreground">
                          نوبت عصر
                        </div>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {afternoonSlots.map((slot) => {
                            const active =
                              activeCartItem.slot?.startTime === slot.startTime;
                            return (
                              <button
                                key={`${slot.startTime}-${slot.therapistId}`}
                                type="button"
                                onClick={() => handlePickSlot(slot)}
                                className={cn(
                                  "flex h-11 items-center justify-center rounded-xl border font-mono text-sm font-semibold tabular-nums transition-all duration-150",
                                  active
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border/80 bg-background hover:border-primary hover:bg-primary/5"
                                )}
                              >
                                {slot.startTime}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => {
                  abortActiveSearch();
                  setStep(shouldSkipStaffStep ? 1 : 2);
                }}
              >
                <ArrowRight className="size-4" />
                {shouldSkipStaffStep
                  ? "بازگشت به انتخاب خدمات"
                  : "بازگشت به انتخاب پرسنل"}
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۴: اطلاعات مراجع و توضیحات */}
        {bookingMode !== null && step === 4 && (
          <form
            onSubmit={handleContinueFromClientForm}
            className="space-y-5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5"
          >
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <User className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  تکمیل اطلاعات مراجع
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {bookingMode === "secretary"
                    ? "مشخصات و توضیحات خود را وارد کنید تا منشی با شما هماهنگ کند"
                    : "مشخصات خود را برای ثبت نهایی نوبت وارد کنید"}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/35 p-3.5 text-xs">
              {cart.map((it) => {
                const srv = serviceMap.get(it.serviceId);
                const m = getCartItemMetrics(it);
                return (
                  <div
                    key={it.serviceId}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-foreground">
                      {srv?.title}
                      {m.subTitles.length > 0
                        ? ` (${m.subTitles.join("، ")})`
                        : ""}
                    </span>
                    {bookingMode === "online" && it.slot && (
                      <span className="font-mono font-semibold text-primary tabular-nums">
                        {it.dateInput} — {it.slot.startTime}
                      </span>
                    )}
                  </div>
                );
              })}

              {bookingMode === "secretary" && secretaryDates.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
                  {secretaryDates.map((d) => (
                    <Badge key={d.jalaliDate} variant="secondary" className="text-[10px]">
                      {d.jalaliDate} ({d.shifts.map((s) => SHIFT_META[s]).join(" / ")})
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="bk-fullname">
                  نام و نام خانوادگی *
                </FieldLabel>
                <Input
                  id="bk-fullname"
                  className="h-11 rounded-xl"
                  placeholder="مثلاً: سارا محمدی"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="bk-phone">شماره تماس *</FieldLabel>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex-1">
                    <MobileNumberInput
                      id="bk-phone"
                      value={phone}
                      onValueChange={(val: string) => setPhone(val)}
                    />
                  </div>
                  {settings.requireOtp && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={otpSending}
                      onClick={handleSendOtp}
                      className="h-11 shrink-0 rounded-xl"
                    >
                      {otpSending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="ml-1.5 size-4" />
                      )}
                      {otpSent ? "ارسال مجدد کد" : "ارسال کد تایید"}
                    </Button>
                  )}
                </div>
              </Field>

              {settings.requireOtp && otpSent && (
                <Field>
                  <FieldLabel htmlFor="bk-otp">کد تایید پیامکی *</FieldLabel>
                  <Input
                    id="bk-otp"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={6}
                    className="h-11 rounded-xl font-mono"
                    placeholder="کد ۶ رقمی"
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(normalizePersianDigits(e.target.value))
                    }
                    required
                  />
                </Field>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {settings.genderFieldMode !== "HIDDEN" && (
                  <Field>
                    <FieldLabel htmlFor="bk-gender">
                      جنسیت{" "}
                      {settings.genderFieldMode === "REQUIRED"
                        ? "*"
                        : "(اختیاری)"}
                    </FieldLabel>
                    <Select
                      value={gender}
                      items={[
                        { value: "NONE", label: "انتخاب کنید" },
                        { value: "FEMALE", label: "خانم" },
                        { value: "MALE", label: "آقا" },
                      ]}
                      onValueChange={(v) => setGender(v || "NONE")}
                    >
                      <SelectTrigger
                        id="bk-gender"
                        className="h-11 w-full rounded-xl"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">انتخاب کنید</SelectItem>
                        <SelectItem value="FEMALE">خانم</SelectItem>
                        <SelectItem value="MALE">آقا</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}

                {settings.birthDateFieldMode !== "HIDDEN" && (
                  <Field>
                    <FieldLabel htmlFor="bk-birth">
                      تاریخ تولد{" "}
                      {settings.birthDateFieldMode === "REQUIRED"
                        ? "*"
                        : "(اختیاری)"}
                    </FieldLabel>
                    <Input
                      id="bk-birth"
                      dir="ltr"
                      className="h-11 rounded-xl font-mono"
                      placeholder="1375/05/12"
                      value={birthDate}
                      onChange={(e) =>
                        setBirthDate(normalizePersianDigits(e.target.value))
                      }
                    />
                    <FieldDescription className="text-[11px]">
                      فرمت شمسی: سال/ماه/روز
                    </FieldDescription>
                  </Field>
                )}
              </div>

              {settings.nationalIdFieldMode !== "HIDDEN" && (
                <Field data-invalid={isNationalIdInvalid || undefined}>
                  <FieldLabel htmlFor="bk-natid">
                    کد ملی{" "}
                    {settings.nationalIdFieldMode === "REQUIRED"
                      ? "*"
                      : "(اختیاری)"}
                  </FieldLabel>
                  <Input
                    id="bk-natid"
                    dir="ltr"
                    maxLength={10}
                    inputMode="numeric"
                    className="h-11 rounded-xl font-mono"
                    placeholder="۱۰ رقم کد ملی"
                    aria-invalid={isNationalIdInvalid}
                    value={nationalId}
                    onChange={(e) =>
                      setNationalId(normalizePersianDigits(e.target.value))
                    }
                  />
                  {isNationalIdInvalid && (
                    <FieldError>کد ملی وارد شده معتبر نیست.</FieldError>
                  )}
                </Field>
              )}

              <Field>
                <FieldLabel htmlFor="bk-notes">توضیحات (اختیاری)</FieldLabel>
                <Textarea
                  id="bk-notes"
                  rows={2}
                  className="rounded-xl"
                  placeholder="اگر نکته خاصی دارید بنویسید..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
            </FieldGroup>

            <div className="flex flex-col-reverse gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(3)}
              >
                <ArrowRight className="size-4" />
                بازگشت به مرحله قبل
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting || isNationalIdInvalid}
                className="h-11 w-full rounded-xl text-sm font-bold sm:w-auto sm:min-w-[200px]"
              >
                {isSubmitting && (
                  <Loader2 className="ml-2 size-4 animate-spin" />
                )}
                {bookingMode === "secretary"
                  ? "ثبت درخواست برای منشی"
                  : needsPaymentStep
                  ? "ادامه و پرداخت بیعانه"
                  : "ثبت نهایی نوبت"}
              </Button>
            </div>
          </form>
        )}

        {/* مرحله ۵: پرداخت بیعانه (فقط حالت آنلاین) */}
        {bookingMode === "online" && step === 5 && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <CreditCard className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  پرداخت آنلاین بیعانه رزرو
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  جزئیات نوبت و مبلغ قابل پرداخت را بررسی کنید
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border/70 bg-muted/35 p-4 text-xs">
              {cart.map((it) => {
                const srv = serviceMap.get(it.serviceId);
                return (
                  <div
                    key={it.serviceId}
                    className="flex items-center justify-between gap-2"
                  >
                    <strong className="text-foreground">{srv?.title}</strong>
                    <span className="font-mono text-foreground tabular-nums">
                      {it.dateInput} — {it.slot?.startTime}
                    </span>
                  </div>
                );
              })}

              <div className="flex items-center justify-between border-t border-border/70 pt-3 text-sm">
                <span className="font-bold text-foreground">
                  مبلغ قابل پرداخت:
                </span>
                <strong className="inline-flex items-center gap-1 font-mono text-base text-primary tabular-nums">
                  {effectivePaymentInfo.amount.toLocaleString("fa-IR")}
                  <TomanIcon className="size-4" />
                </strong>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs leading-relaxed text-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{getPolicyDescription(effectivePaymentInfo.policy)}</span>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(4)}
              >
                <ArrowRight className="size-4" />
                بازگشت به اطلاعات مراجع
              </Button>

              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  const testRef = `TEST-${Date.now().toString().slice(-6)}`;
                  void finalizeBooking(testRef);
                }}
                className="h-11 w-full rounded-xl text-sm font-bold sm:w-auto sm:min-w-[220px]"
              >
                {isSubmitting ? (
                  <Loader2 className="ml-2 size-4 animate-spin" />
                ) : (
                  <Check className="ml-2 size-4" />
                )}
                پرداخت و ثبت نهایی نوبت (آزمایشی)
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۶: رسید نهایی */}
        {step === 6 && (secretaryReceiptDone || receipt) && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-6 text-center shadow-2xs">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary">
              <CheckCircle2 className="size-8" />
            </div>

            {secretaryReceiptDone ? (
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-foreground">
                  درخواست نوبت شما برای پذیرش ثبت شد
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  منشی کلینیک {clinic.name} روزها و شیفت‌های پیشنهادی شما را بررسی کرده و برای هماهنگی زمان دقیق با شما تماس خواهد گرفت.
                </p>
              </div>
            ) : (
              receipt && (
                <>
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-foreground">
                      درخواست نوبت شما با موفقیت ثبت شد
                    </h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      نوبت شما در وضعیت «{receipt.statusLabel}» ثبت گردید و پس از بررسی پذیرش کلینیک نهایی خواهد شد.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-xl border border-border/70 bg-muted/35 p-4 text-right text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">کلینیک:</span>
                      <strong className="text-foreground">
                        {receipt.clinicName}
                      </strong>
                    </div>

                    {receipt.items.map((it, idx) => (
                      <div
                        key={idx}
                        className="space-y-1 border-t border-border/70 pt-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-foreground">
                            {it.serviceTitle}
                          </strong>
                          <span className="font-mono text-foreground tabular-nums">
                            {it.jalaliDate} — {it.startTime} تا {it.endTime}
                          </span>
                        </div>
                        {it.subServiceTitles.length > 0 && (
                          <div className="text-[11px] text-muted-foreground">
                            زیرسرویس‌ها: {it.subServiceTitles.join("، ")}
                          </div>
                        )}
                      </div>
                    ))}

                    {receipt.totalDepositAmount > 0 && (
                      <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                        <span className="text-muted-foreground">
                          بیعانه پرداخت‌شده:
                        </span>
                        <strong className="inline-flex items-center gap-1 font-mono text-primary tabular-nums">
                          {receipt.totalDepositAmount.toLocaleString("fa-IR")}
                          <TomanIcon className="size-3.5" />
                        </strong>
                      </div>
                    )}
                  </div>
                </>
              )
            )}

            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl px-6"
              onClick={resetAll}
            >
              بازگشت به صفحه اصلی رزرو
            </Button>
          </section>
        )}

        {/* کارت اطلاعات تماس و لوکیشن کلینیک */}
        {hasContactInfo && (
          <footer className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2 border-b border-border/70 pb-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <MapPin className="size-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  اطلاعات تماس و موقعیت مکانی کلینیک
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  راه‌های ارتباطی و مسیریابی مستقیم به {clinic.name}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              {(clinic.landlinePhone || clinic.secondaryPhone) && (
                <div className="flex flex-wrap items-center gap-2">
                  {clinic.landlinePhone && (
                    <a
                      href={`tel:${clinic.landlinePhone}`}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/80 bg-background px-3.5 font-mono text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <Phone className="size-3.5 text-primary" />
                      <span dir="ltr">{clinic.landlinePhone}</span>
                    </a>
                  )}
                  {clinic.secondaryPhone && (
                    <a
                      href={`tel:${clinic.secondaryPhone}`}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/80 bg-background px-3.5 font-mono text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <Phone className="size-3.5 text-primary" />
                      <span dir="ltr">{clinic.secondaryPhone}</span>
                    </a>
                  )}
                </div>
              )}

              {fullAddressText && (
                <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-3.5">
                  <div className="flex items-start gap-2 leading-relaxed text-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{fullAddressText}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      nativeButton={false}
                      className="h-9 gap-1.5 rounded-lg text-xs"
                      render={
                        <a
                          href={googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <Navigation className="size-3.5 text-primary" />
                      مسیریابی در گوگل‌مپ
                      <ExternalLink className="size-3 opacity-60" />
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      nativeButton={false}
                      className="h-9 gap-1.5 rounded-lg text-xs"
                      render={
                        <a
                          href={neshanMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <MapPin className="size-3.5 text-primary" />
                      مشاهده در نقشه نشان
                      <ExternalLink className="size-3 opacity-60" />
                    </Button>
                  </div>
                </div>
              )}

              {(clinic.instagram || clinic.website) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {clinic.instagram && (
                    <a
                      href={formatInstagramUrl(clinic.instagram)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <InstagramIcon className="size-3.5 text-primary" />
                      <span dir="ltr">{clinic.instagram}</span>
                    </a>
                  )}
                  {clinic.website && (
                    <a
                      href={formatWebsiteUrl(clinic.website)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <Globe className="size-3.5 text-primary" />
                      <span dir="ltr">{clinic.website}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
