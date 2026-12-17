"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Globe,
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
  getPublicAvailableSlotsAction,
  sendBookingOtpAction,
  submitOnlineBookingAction,
  type PublicSlotOption,
} from "@/app/book/[slug]/actions";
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

interface OnlineBookingClientProps {
  clinic: PublicBookingClinic;
  settings: PublicBookingSettings;
  services: PublicBookingService[];
  staff: PublicBookingStaff[];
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
  const handle = trimmed.replace(/^@/, "");
  return `https://instagram.com/${handle}`;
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
  todayJalali,
}: OnlineBookingClientProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [serviceSearch, setServiceSearch] = React.useState("");

  // انتخاب‌های کاربر
  const [selectedServiceId, setSelectedServiceId] = React.useState<string>("");
  const [selectedSubServiceId, setSelectedSubServiceId] =
    React.useState<string>("");
  const [selectedStaffId, setSelectedStaffId] = React.useState<string>("ANY");
  const [viewMonth, setViewMonth] = React.useState<{ jy: number; jm: number }>({
    jy: todayJalali.jy,
    jm: todayJalali.jm,
  });
  const [selectedDate, setSelectedDate] = React.useState<string>("");
  const [selectedSlot, setSelectedSlot] =
    React.useState<PublicSlotOption | null>(null);

  // اسلات‌های آزاد
  const [slots, setSlots] = React.useState<PublicSlotOption[]>([]);
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [slotsReason, setSlotsReason] = React.useState<string | null>(null);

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
  const [receipt, setReceipt] = React.useState<{
    clinicName: string;
    serviceTitle: string;
    jalaliDate: string;
    startTime: string;
    endTime: string;
    statusLabel: string;
    depositAmount: number;
  } | null>(null);

  const normalizedNationalId = normalizePersianDigits(nationalId)
    .replace(/\D/g, "")
    .trim();
  const isNationalIdInvalid =
    normalizedNationalId !== "" && !isValidNationalId(normalizedNationalId);

  const todayKey = React.useMemo(
    () => formatJalaliKey(todayJalali.jy, todayJalali.jm, todayJalali.jd),
    [todayJalali]
  );

  const monthCells = React.useMemo(
    () => buildJalaliMonthCells(viewMonth.jy, viewMonth.jm, todayJalali),
    [viewMonth.jy, viewMonth.jm, todayJalali]
  );

  const monthsAhead =
    (viewMonth.jy - todayJalali.jy) * 12 + (viewMonth.jm - todayJalali.jm);
  const canGoPrevMonth = monthsAhead > 0;
  const canGoNextMonth = monthsAhead < 6;

  function handlePrevMonth() {
    if (!canGoPrevMonth) return;
    const nextJy = viewMonth.jm === 1 ? viewMonth.jy - 1 : viewMonth.jy;
    const nextJm = viewMonth.jm === 1 ? 12 : viewMonth.jm - 1;
    setViewMonth({ jy: nextJy, jm: nextJm });
    const isCurrentMonth =
      nextJy === todayJalali.jy && nextJm === todayJalali.jm;
    setSelectedDate(
      isCurrentMonth ? todayKey : formatJalaliKey(nextJy, nextJm, 1)
    );
  }

  function handleNextMonth() {
    if (!canGoNextMonth) return;
    const nextJy = viewMonth.jm === 12 ? viewMonth.jy + 1 : viewMonth.jy;
    const nextJm = viewMonth.jm === 12 ? 1 : viewMonth.jm + 1;
    setViewMonth({ jy: nextJy, jm: nextJm });
    setSelectedDate(formatJalaliKey(nextJy, nextJm, 1));
  }

  const selectedService = React.useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const selectedSubService = React.useMemo(
    () =>
      selectedService?.subServices.find(
        (sub) => sub.id === selectedSubServiceId
      ) || null,
    [selectedService, selectedSubServiceId]
  );

  const eligibleStaff = React.useMemo(() => {
    if (!selectedServiceId) return [];
    return staff.filter(
      (st) =>
        st.hasAllServicesAccess ||
        st.assignedServiceIds.includes(selectedServiceId)
    );
  }, [staff, selectedServiceId]);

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
    const resolvedTherapistId =
      selectedSlot?.therapistId ||
      (selectedStaffId !== "ANY" ? selectedStaffId : null);

    const staffRule = resolvedTherapistId
      ? settings.staffDepositRules.find(
          (r) => r.clinicUserId === resolvedTherapistId
        )
      : undefined;

    const mode = staffRule ? staffRule.paymentMode : settings.paymentMode;
    const depositVal = staffRule
      ? staffRule.depositAmount
      : settings.depositAmount;
    const policy: "FORFEIT" | "WALLET_CREDIT" | "REFUND" =
      staffRule &&
      staffRule.noShowPolicy &&
      staffRule.noShowPolicy !== "INHERIT"
        ? staffRule.noShowPolicy
        : settings.noShowPolicy;

    const basePrice = selectedSubService?.price ?? 0;
    let amount = 0;
    if (mode === "DEPOSIT_FIXED") amount = Math.max(0, depositVal);
    else if (mode === "DEPOSIT_PERCENT")
      amount = Math.max(0, Math.round((basePrice * depositVal) / 100));
    else if (mode === "FULL") amount = Math.max(0, basePrice);

    return { amount, policy };
  }, [settings, selectedSlot, selectedStaffId, selectedSubService]);

  const needsPaymentStep = effectivePaymentInfo.amount > 0;

  function getStaffDepositBadge(staffId: string): string | null {
    const rule = settings.staffDepositRules.find(
      (r) => r.clinicUserId === staffId
    );
    const mode = rule ? rule.paymentMode : settings.paymentMode;
    if (mode === "NONE") return null;
    if (mode === "FULL") return "پرداخت کامل";
    return "نیازمند بیعانه";
  }

  React.useEffect(() => {
    if (step !== 3 || !selectedServiceId || !selectedDate) return;

    let cancelled = false;
    setSlotsLoading(true);
    setSlotsReason(null);
    setSelectedSlot(null);

    getPublicAvailableSlotsAction({
      slug: settings.slug,
      serviceId: selectedServiceId,
      subServiceId: selectedSubServiceId || null,
      therapistId: selectedStaffId,
      dateInput: selectedDate,
    })
      .then((res) => {
        if (cancelled) return;
        setSlots(res.slots || []);
        setSlotsReason(res.reason || null);
      })
      .catch(() => {
        if (cancelled) return;
        setSlots([]);
        setSlotsReason("خطا در دریافت ساعت‌های خالی.");
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    step,
    settings.slug,
    selectedServiceId,
    selectedSubServiceId,
    selectedStaffId,
    selectedDate,
  ]);

  const morningSlots = React.useMemo(
    () => slots.filter((s) => Number(s.startTime.split(":")[0]) < 13),
    [slots]
  );
  const afternoonSlots = React.useMemo(
    () => slots.filter((s) => Number(s.startTime.split(":")[0]) >= 13),
    [slots]
  );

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

  async function finalizeBooking(paymentTrackingCode?: string) {
    if (!selectedSlot) return;
    setIsSubmitting(true);

    const res = await submitOnlineBookingAction({
      slug: settings.slug,
      serviceId: selectedServiceId,
      subServiceId: selectedSubServiceId || null,
      therapistId: selectedSlot.therapistId || selectedStaffId,
      spaceId: selectedSlot.spaceId,
      dateInput: selectedDate,
      startTime: selectedSlot.startTime,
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

    if (needsPaymentStep) {
      setStep(5);
    } else {
      void finalizeBooking();
    }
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

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-background text-foreground transition-colors duration-200"
    >
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-5 pb-12 sm:py-8">
        {/* هدر کلینیک با دکمه تغییر تم روشن/تیره */}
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

        {/* نوار پیشرفت مراحل */}
        {step < 6 && (
          <div className="space-y-2.5 rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-primary">
                مرحله {step.toLocaleString("fa-IR")} از{" "}
                {totalSteps.toLocaleString("fa-IR")}
              </span>
              <span className="font-medium text-muted-foreground">
                {step === 1 && "انتخاب خدمت"}
                {step === 2 && "انتخاب متخصص / پرسنل"}
                {step === 3 && "انتخاب تاریخ و ساعت"}
                {step === 4 && "اطلاعات مراجع"}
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

        {/* مرحله ۱: انتخاب خدمت */}
        {step === 1 && (
          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Stethoscope className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  خدمت مورد نظر خود را انتخاب کنید
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  برای شروع رزرو، یکی از خدمات کلینیک را لمس کنید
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
                  const isSelected = selectedServiceId === srv.id;
                  return (
                    <div
                      key={srv.id}
                      className={cn(
                        "rounded-xl border transition-all duration-150",
                        isSelected
                          ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                          : "border-border/80 bg-background/50 hover:border-primary/40"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedServiceId(srv.id);
                          setSelectedSubServiceId(
                            srv.subServices.length === 1
                              ? srv.subServices[0].id
                              : ""
                          );
                          if (srv.subServices.length <= 1) {
                            setStep(2);
                          }
                        }}
                        className="flex min-h-[56px] w-full items-center justify-between gap-3 p-3.5 text-start"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-foreground">
                            {srv.title}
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

                      {isSelected && srv.subServices.length > 1 && (
                        <div className="space-y-2 border-t border-border/70 px-3.5 py-3">
                          <div className="text-[11px] font-semibold text-muted-foreground">
                            زیرخدمت مورد نظر را انتخاب کنید:
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {srv.subServices.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  setSelectedSubServiceId(sub.id);
                                  setStep(2);
                                }}
                                className={cn(
                                  "flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition-colors",
                                  selectedSubServiceId === sub.id
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border/80 bg-card hover:border-primary/50"
                                )}
                              >
                                <span className="font-medium">{sub.title}</span>
                                {sub.price > 0 && (
                                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                    {sub.price.toLocaleString("fa-IR")}
                                    <TomanIcon className="size-3.5" />
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* مرحله ۲: انتخاب پرسنل */}
        {step === 2 && (
          <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Users className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  انتخاب متخصص / پرسنل
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  خدمت انتخاب‌شده: {selectedService?.title}
                  {selectedSubService ? ` (${selectedSubService.title})` : ""}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedStaffId("ANY");
                  setViewMonth({ jy: todayJalali.jy, jm: todayJalali.jm });
                  setSelectedDate(todayKey);
                  setStep(3);
                }}
                className={cn(
                  "flex min-h-[60px] w-full items-center justify-between rounded-xl border p-3.5 text-start transition-all duration-150",
                  selectedStaffId === "ANY"
                    ? "border-primary bg-primary/5"
                    : "border-border/80 bg-background/50 hover:border-primary/40"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <Sparkles className="size-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-foreground">
                      اولین نوبت آزاد (فرقی ندارد)
                    </div>
                    <div className="text-xs text-muted-foreground">
                      نمایش سریع‌ترین زمان‌های خالی تمام پرسنل این خدمت
                    </div>
                  </div>
                </div>
                <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
              </button>

              {eligibleStaff.map((st) => {
                const depositBadge = getStaffDepositBadge(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setSelectedStaffId(st.id);
                      setViewMonth({ jy: todayJalali.jy, jm: todayJalali.jm });
                      setSelectedDate(todayKey);
                      setStep(3);
                    }}
                    className={cn(
                      "flex min-h-[60px] w-full items-center justify-between rounded-xl border p-3.5 text-start transition-all duration-150",
                      selectedStaffId === st.id
                        ? "border-primary bg-primary/5"
                        : "border-border/80 bg-background/50 hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <User className="size-4" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground">
                            {st.fullName}
                          </span>
                          {depositBadge && (
                            <Badge variant="secondary" className="text-[10px]">
                              {depositBadge}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {st.specialty || st.jobTitle}
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                );
              })}
            </div>

            {/* فوتر بازگشت در پایین کارت */}
            <div className="border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(1)}
              >
                <ArrowRight className="size-4" />
                بازگشت به انتخاب خدمت
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۳: انتخاب ماه، روز و نمایش خودکار ساعت‌های خالی */}
        {step === 3 && (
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
                  روز مورد نظر را انتخاب کنید تا ساعت‌های آزاد نمایش داده شوند
                </p>
              </div>
            </div>

            {/* تقویم ماهانه شمسی */}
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

                  const active = selectedDate === cell.jalaliKey;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={cell.isPast}
                      onClick={() => setSelectedDate(cell.jalaliKey)}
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

            {/* ساعت‌های خالی تاریخ انتخاب‌شده */}
            <div className="space-y-4">
              {slotsLoading ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="h-11 rounded-xl" />
                  ))}
                </div>
              ) : slots.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-center text-xs leading-relaxed text-muted-foreground">
                  {slotsReason ||
                    "در این تاریخ زمان خالی یافت نشد. لطفاً روز دیگری را انتخاب کنید."}
                </div>
              ) : (
                <>
                  {morningSlots.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-muted-foreground">
                        نوبت صبح
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {morningSlots.map((slot) => {
                          const active =
                            selectedSlot?.startTime === slot.startTime;
                          return (
                            <button
                              key={`${slot.startTime}-${slot.therapistId}`}
                              type="button"
                              onClick={() => {
                                setSelectedSlot(slot);
                                setStep(4);
                              }}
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
                            selectedSlot?.startTime === slot.startTime;
                          return (
                            <button
                              key={`${slot.startTime}-${slot.therapistId}`}
                              type="button"
                              onClick={() => {
                                setSelectedSlot(slot);
                                setStep(4);
                              }}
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

            {/* فوتر بازگشت در پایین کارت */}
            <div className="border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(2)}
              >
                <ArrowRight className="size-4" />
                بازگشت به انتخاب پرسنل
              </Button>
            </div>
          </section>
        )}

        {/* مرحله ۴: اطلاعات مراجع و OTP شرطی */}
        {step === 4 && (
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
                  مشخصات خود را برای ثبت نهایی نوبت وارد کنید
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-foreground">
                {selectedService?.title}
                {selectedSubService ? ` (${selectedSubService.title})` : ""}
              </span>
              <span className="font-mono font-semibold text-primary tabular-nums">
                {selectedDate} — ساعت {selectedSlot?.startTime}
              </span>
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
                      <SelectTrigger id="bk-gender" className="h-11 w-full rounded-xl">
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

            {/* فوتر دکمه‌های اقدام و بازگشت در پایین کارت */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl text-xs font-semibold sm:w-auto sm:px-5"
                onClick={() => setStep(3)}
              >
                <ArrowRight className="size-4" />
                بازگشت به تاریخ و ساعت
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting || isNationalIdInvalid}
                className="h-11 w-full rounded-xl text-sm font-bold sm:w-auto sm:min-w-[200px]"
              >
                {isSubmitting && (
                  <Loader2 className="ml-2 size-4 animate-spin" />
                )}
                {needsPaymentStep ? "ادامه و پرداخت بیعانه" : "ثبت نهایی نوبت"}
              </Button>
            </div>
          </form>
        )}

        {/* مرحله ۵: پرداخت بیعانه یا هزینه کل (شرطی) */}
        {step === 5 && (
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
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">خدمت:</span>
                <strong className="text-foreground">
                  {selectedService?.title}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">زمان نوبت:</span>
                <span className="font-mono text-foreground tabular-nums">
                  {selectedDate} — ساعت {selectedSlot?.startTime}
                </span>
              </div>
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

            {/* فوتر دکمه‌های پرداخت و بازگشت در پایین کارت */}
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
        {step === 6 && receipt && (
          <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-6 text-center shadow-2xs">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary">
              <CheckCircle2 className="size-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-bold text-foreground">
                درخواست نوبت شما با موفقیت ثبت شد
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                نوبت شما در وضعیت «{receipt.statusLabel}» ثبت گردید و پس از بررسی پذیرش کلینیک نهایی خواهد شد.
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/35 p-4 text-right text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">کلینیک:</span>
                <strong className="text-foreground">{receipt.clinicName}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">خدمت:</span>
                <strong className="text-foreground">
                  {receipt.serviceTitle}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">تاریخ:</span>
                <strong className="font-mono text-foreground tabular-nums">
                  {receipt.jalaliDate}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">ساعت:</span>
                <strong className="font-mono text-foreground tabular-nums">
                  {receipt.startTime} تا {receipt.endTime}
                </strong>
              </div>
              {receipt.depositAmount > 0 && (
                <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                  <span className="text-muted-foreground">
                    بیعانه پرداخت‌شده:
                  </span>
                  <strong className="inline-flex items-center gap-1 font-mono text-primary tabular-nums">
                    {receipt.depositAmount.toLocaleString("fa-IR")}
                    <TomanIcon className="size-3.5" />
                  </strong>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl px-6"
              onClick={() => {
                setStep(1);
                setSelectedServiceId("");
                setSelectedSubServiceId("");
                setSelectedSlot(null);
                setReceipt(null);
              }}
            >
              رزرو نوبت جدید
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
              {/* شماره‌های تماس */}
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

              {/* آدرس و مسیریابی */}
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

              {/* اینستاگرام و وب‌سایت */}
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
