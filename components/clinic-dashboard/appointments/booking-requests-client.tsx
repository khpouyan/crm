"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  FolderOpen,
  History,
  Loader2,
  MessageSquareText,
  Phone,
  PhoneCall,
  Plus,
  Search,
  Trash2,
  User,
  UserPlus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/ui/responsive-dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { MobileNumberInput } from "@/components/ui/mobile-number-input";
import { toastManager } from "@/components/ui/toast";
import { cn } from "@/lib/core/utils";
import { formatJalali } from "@/lib/localization/jalali";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { isValidNationalId } from "@/lib/localization/national-id";
import {
  createClientFromBookingRequestAction,
  createManualBookingRequestAction,
  deleteBookingRequestAction,
  updateBookingRequestAction,
  type ContactLogEntry,
} from "@/app/clinic-dashboard/(dashboard)/booking-requests/actions";

export type BookingChannel =
  | "ONLINE_BOOKING"
  | "CLIENT_PORTAL"
  | "INSTAGRAM"
  | "TELEGRAM"
  | "BALE"
  | "MANUAL";

export type ContactOutcome = "NO_ANSWER" | "PHONE_OFF" | "BUSY" | "ANSWERED";

export interface BookingRequestRow {
  id: string;
  clientId: string | null;
  clientFileNumber: number | null;
  fullName: string;
  phone: string;
  gender: string | null;
  birthDateJalali: string | null;
  nationalId: string | null;
  channel: BookingChannel;
  requestedItems: Array<{
    serviceId: string;
    serviceTitle: string;
    subServiceTitles?: string[];
    staffName?: string | null;
  }>;
  preferredDates: Array<{
    jalaliDate: string;
    shifts: Array<"MORNING" | "AFTERNOON" | "NIGHT">;
  }>;
  notes: string | null;
  status: "PENDING" | "CONTACTED" | "SCHEDULED" | "CANCELED";
  contactOutcome: ContactOutcome | null;
  contactLogs: ContactLogEntry[];
  secretaryNote: string | null;
  createdAtIso: string;
}

interface BookingRequestsClientProps {
  clinicName: string;
  initialRequests: BookingRequestRow[];
  services: Array<{
    id: string;
    title: string;
    subServices: Array<{ id: string; title: string }>;
  }>;
  staffList: Array<{
    id: string;
    fullName: string;
    jobTitle: string;
  }>;
  is24Hours: boolean;
}

const STATUS_META: Record<
  BookingRequestRow["status"],
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  PENDING: { label: "در انتظار بررسی", variant: "default" },
  CONTACTED: { label: "تماس گرفته شد", variant: "secondary" },
  SCHEDULED: { label: "نوبت ثبت شد", variant: "outline" },
  CANCELED: { label: "لغو شده", variant: "destructive" },
};

const CONTACT_OUTCOME_META: Record<
  ContactOutcome,
  { label: string; className: string }
> = {
  NO_ANSWER: {
    label: "جواب ندادند",
    className:
      "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  PHONE_OFF: {
    label: "خاموش بود",
    className:
      "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-300",
  },
  BUSY: {
    label: "مشغول بود",
    className:
      "border-orange-500/40 bg-orange-500/10 text-orange-800 dark:text-orange-300",
  },
  ANSWERED: {
    label: "پاسخ داد / در حال هماهنگی",
    className:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  },
};

const CHANNEL_META: Record<BookingChannel, { label: string; className: string }> =
  {
    ONLINE_BOOKING: {
      label: "پلتفرم نوبت‌دهی",
      className: "border-primary/30 bg-primary/10 text-primary",
    },
    CLIENT_PORTAL: {
      label: "پرتال مراجعین",
      className:
        "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
    },
    INSTAGRAM: {
      label: "اینستاگرام",
      className:
        "border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-300",
    },
    TELEGRAM: {
      label: "تلگرام",
      className:
        "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    },
    BALE: {
      label: "بله",
      className:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    },
    MANUAL: {
      label: "ثبت دستی / تلفنی",
      className: "border-border bg-muted text-muted-foreground",
    },
  };

const SHIFT_LABELS: Record<"MORNING" | "AFTERNOON" | "NIGHT", string> = {
  MORNING: "صبح",
  AFTERNOON: "عصر",
  NIGHT: "شب",
};

function formatTimeTehran(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function BookingRequestsClient({
  clinicName,
  initialRequests,
  services,
  staffList,
  is24Hours,
}: BookingRequestsClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [statusTab, setStatusTab] = React.useState<string>("PENDING");
  const [channelFilter, setChannelFilter] = React.useState<string>("ALL");
  const [isPending, startTransition] = React.useTransition();

  // --- مودال ثبت دستی درخواست (دکمه + شناور پایین سمت چپ) ---
  const [manualOpen, setManualOpen] = React.useState(false);
  const [mFullName, setMFullName] = React.useState("");
  const [mPhone, setMPhone] = React.useState("");
  const [mChannel, setMChannel] = React.useState<BookingChannel>("INSTAGRAM");
  const [mGender, setMGender] = React.useState("NONE");
  const [mNationalId, setMNationalId] = React.useState("");
  const [mServiceId, setMServiceId] = React.useState(services[0]?.id || "");
  const [mSubServiceIds, setMSubServiceIds] = React.useState<string[]>([]);
  const [mStaffId, setMStaffId] = React.useState("ANY");
  const [mDateText, setMDateText] = React.useState("");
  const [mShifts, setMShifts] = React.useState<
    Array<"MORNING" | "AFTERNOON" | "NIGHT">
  >(["MORNING"]);
  const [mNotes, setMNotes] = React.useState("");

  // --- مودال بررسی و ویرایش پیش از تشکیل پرونده ---
  const [clientModalRow, setClientModalRow] =
    React.useState<BookingRequestRow | null>(null);
  const [cfFullName, setCfFullName] = React.useState("");
  const [cfPhone, setCfPhone] = React.useState("");
  const [cfGender, setCfGender] = React.useState("NONE");
  const [cfBirthDate, setCfBirthDate] = React.useState("");
  const [cfNationalId, setCfNationalId] = React.useState("");
  const [cfNotes, setCfNotes] = React.useState("");

  // --- مودال تغییر وضعیت و ثبت تماس ---
  const [editingRow, setEditingRow] = React.useState<BookingRequestRow | null>(
    null
  );
  const [editStatus, setEditStatus] =
    React.useState<BookingRequestRow["status"]>("PENDING");
  const [editOutcome, setEditOutcome] =
    React.useState<ContactOutcome>("NO_ANSWER");
  const [editNote, setEditNote] = React.useState("");

  // --- مودال حذف ---
  const [deletingRow, setDeletingRow] =
    React.useState<BookingRequestRow | null>(null);

  const normalizedCfNatId = normalizePersianDigits(cfNationalId)
    .replace(/\D/g, "")
    .trim();
  const isCfNationalIdInvalid =
    normalizedCfNatId !== "" && !isValidNationalId(normalizedCfNatId);

  const normalizedMNatId = normalizePersianDigits(mNationalId)
    .replace(/\D/g, "")
    .trim();
  const isMNationalIdInvalid =
    normalizedMNatId !== "" && !isValidNationalId(normalizedMNatId);

  const selectedManualService = React.useMemo(
    () => services.find((s) => s.id === mServiceId) || null,
    [services, mServiceId]
  );

  // شمارنده هر تب
  const counts = React.useMemo(() => {
    const c = {
      ALL: initialRequests.length,
      PENDING: 0,
      CONTACTED: 0,
      SCHEDULED: 0,
      CANCELED: 0,
    };
    for (const r of initialRequests) {
      if (r.status in c) {
        c[r.status] += 1;
      }
    }
    return c;
  }, [initialRequests]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialRequests.filter((r) => {
      if (statusTab !== "ALL" && r.status !== statusTab) return false;
      if (channelFilter !== "ALL" && r.channel !== channelFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.phone.includes(q) ||
        r.requestedItems.some((it) =>
          it.serviceTitle.toLowerCase().includes(q)
        )
      );
    });
  }, [initialRequests, search, statusTab, channelFilter]);

  function openManualModal() {
    setMFullName("");
    setMPhone("");
    setMChannel("INSTAGRAM");
    setMGender("NONE");
    setMNationalId("");
    setMServiceId(services[0]?.id || "");
    setMSubServiceIds([]);
    setMStaffId("ANY");
    setMDateText("");
    setMShifts(["MORNING"]);
    setMNotes("");
    setManualOpen(true);
  }

  function toggleManualShift(sh: "MORNING" | "AFTERNOON" | "NIGHT") {
    setMShifts((prev) => {
      if (prev.includes(sh)) {
        return prev.length === 1 ? prev : prev.filter((x) => x !== sh);
      }
      return [...prev, sh];
    });
  }

  function handleCreateManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isMNationalIdInvalid) return;

    const cleanDate = normalizePersianDigits(mDateText).trim();
    const preferredDates = cleanDate
      ? [{ jalaliDate: cleanDate, shifts: mShifts }]
      : [];

    startTransition(async () => {
      const res = await createManualBookingRequestAction({
        fullName: mFullName,
        phone: mPhone,
        channel: mChannel,
        gender: mGender !== "NONE" ? mGender : null,
        nationalId: normalizedMNatId || null,
        serviceId: mServiceId,
        subServiceIds: mSubServiceIds,
        staffId: mStaffId,
        preferredDates,
        notes: mNotes,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت درخواست",
          description: res.error || "ثبت دستی درخواست ناموفق بود.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "درخواست ثبت شد",
        description: "درخواست جدید با موفقیت در صف در انتظار نوبت‌دهی قرار گرفت.",
      });
      setManualOpen(false);
      setStatusTab("PENDING");
      router.refresh();
    });
  }

  function openCreateClientModal(row: BookingRequestRow) {
    setClientModalRow(row);
    setCfFullName(row.fullName || "");
    setCfPhone(row.phone || "");
    setCfGender(row.gender || "NONE");
    setCfBirthDate(row.birthDateJalali || "");
    setCfNationalId(row.nationalId || "");
    setCfNotes(row.notes || "");
  }

  function handleConfirmCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!clientModalRow || isCfNationalIdInvalid) return;

    const targetRow = clientModalRow;
    startTransition(async () => {
      const res = await createClientFromBookingRequestAction({
        requestId: targetRow.id,
        fullName: cfFullName,
        phone: cfPhone,
        gender: cfGender !== "NONE" ? cfGender : null,
        birthDate: cfBirthDate.trim() || null,
        nationalId: normalizedCfNatId || null,
        notes: cfNotes.trim() || null,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در تشکیل پرونده",
          description: res.error || "تشکیل پرونده ناموفق بود.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: res.alreadyExisted
          ? "به پرونده موجود متصل شد"
          : "پرونده با موفقیت تشکیل شد",
        description: res.fileNumber
          ? `شماره پرونده: ${res.fileNumber.toLocaleString("fa-IR")}`
          : `پرونده برای ${cfFullName} آماده است.`,
      });
      setClientModalRow(null);
      router.refresh();
    });
  }

  function openEditDialog(row: BookingRequestRow) {
    setEditingRow(row);
    setEditStatus(row.status);
    setEditOutcome(row.contactOutcome || "NO_ANSWER");
    setEditNote(row.secretaryNote || "");
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingRow) return;
    startTransition(async () => {
      const res = await updateBookingRequestAction({
        id: editingRow.id,
        status: editStatus,
        contactOutcome: editStatus === "CONTACTED" ? editOutcome : null,
        secretaryNote: editNote,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در به‌روزرسانی",
          description: res.error || "ذخیره تغییرات ناموفق بود.",
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "وضعیت درخواست به‌روزرسانی شد",
      });
      setEditingRow(null);
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deletingRow) return;
    const targetId = deletingRow.id;
    startTransition(async () => {
      const res = await deleteBookingRequestAction(targetId);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف درخواست",
          description: res.error || "حذف درخواست ناموفق بود.",
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "درخواست حذف شد",
      });
      setDeletingRow(null);
      router.refresh();
    });
  }

  const availableManualShifts: Array<"MORNING" | "AFTERNOON" | "NIGHT"> =
    is24Hours ? ["MORNING", "AFTERNOON", "NIGHT"] : ["MORNING", "AFTERNOON"];

  return (
    <div className="space-y-5 p-4 pb-24 md:p-0 md:pb-24" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            در انتظار نوبت‌دهی
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            مدیریت صف درخواست‌های نوبت‌دهی، ثبت نتیجه تماس برای شیفت بعدی و پیگیری کانال‌های مختلف ({clinicName})
          </p>
        </div>

        <Badge variant="secondary" className="w-fit text-xs tabular-nums">
          {(counts.PENDING + counts.CONTACTED).toLocaleString("fa-IR")} مورد نیازمند پیگیری
        </Badge>
      </div>

      {/* تب‌های وضعیت درخواست */}
      <Tabs
        value={statusTab}
        onValueChange={(v) => v && setStatusTab(v)}
        dir="rtl"
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl border bg-muted/50 p-1 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger
            value="PENDING"
            className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            در انتظار بررسی
            <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {counts.PENDING.toLocaleString("fa-IR")}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="CONTACTED"
            className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            تماس گرفته شد
            <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {counts.CONTACTED.toLocaleString("fa-IR")}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="SCHEDULED"
            className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            نوبت ثبت شد
            <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {counts.SCHEDULED.toLocaleString("fa-IR")}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="CANCELED"
            className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            لغو شده
            <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {counts.CANCELED.toLocaleString("fa-IR")}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="ALL"
            className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            همه
            <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {counts.ALL.toLocaleString("fa-IR")}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* جستجو و فیلتر کانال ورودی */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="جستجو بر اساس نام مراجع، موبایل یا خدمت..."
            className="h-10 rounded-xl ps-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Select
          value={channelFilter}
          onValueChange={(v) => setChannelFilter(v || "ALL")}
        >
          <SelectTrigger className="h-10 w-full rounded-xl bg-background sm:w-48">
            <SelectValue>
              {channelFilter === "ALL"
                ? "همه کانال‌های ورودی"
                : CHANNEL_META[channelFilter as BookingChannel]?.label ||
                  "همه کانال‌های ورودی"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">همه کانال‌های ورودی</SelectItem>
            {(Object.keys(CHANNEL_META) as BookingChannel[]).map((ch) => (
              <SelectItem key={ch} value={ch}>
                {CHANNEL_META[ch].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* لیست کارت‌ها */}
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            در این بخش هیچ درخواست نوبت‌دهی یافت نشد.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((row) => {
            const meta = STATUS_META[row.status] || STATUS_META.PENDING;
            const channelMeta =
              CHANNEL_META[row.channel] || CHANNEL_META.ONLINE_BOOKING;
            const outcomeMeta = row.contactOutcome
              ? CONTACT_OUTCOME_META[row.contactOutcome]
              : null;

            const firstPreferredDate = row.preferredDates[0]?.jalaliDate;
            const calendarHref = firstPreferredDate
              ? `/clinic-dashboard/calendar?date=${encodeURIComponent(
                  firstPreferredDate
                )}`
              : "/clinic-dashboard/calendar";

            return (
              <Card key={row.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <User className="size-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CardTitle className="text-sm font-bold">
                            {row.fullName}
                          </CardTitle>
                          {row.clientFileNumber && (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              پرونده #{row.clientFileNumber.toLocaleString("fa-IR")}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <a
                            href={`tel:${row.phone}`}
                            dir="ltr"
                            className="inline-flex items-center gap-1 font-mono font-semibold text-primary hover:underline"
                          >
                            <Phone className="size-3" />
                            {row.phone}
                          </a>
                          <span>•</span>
                          <span>{formatJalali(new Date(row.createdAtIso))}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <Badge variant={meta.variant} className="text-[11px]">
                        {meta.label}
                      </Badge>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
                          channelMeta.className
                        )}
                      >
                        {channelMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* نمایش نتیجه آخرین تماس برای منشی شیفت بعدی */}
                  {outcomeMeta && (
                    <div
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold",
                        outcomeMeta.className
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <PhoneCall className="size-3.5" />
                        نتیجه آخرین تماس: {outcomeMeta.label}
                      </span>
                      {row.contactLogs[0] && (
                        <span className="text-[10px] font-normal opacity-90">
                          {row.contactLogs[0].byName} — ساعت{" "}
                          {formatTimeTehran(row.contactLogs[0].at)}
                        </span>
                      )}
                    </div>
                  )}
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="space-y-1.5 rounded-xl border bg-muted/25 p-3">
                    <div className="font-semibold text-foreground">
                      خدمات درخواستی:
                    </div>
                    {row.requestedItems.map((it, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-1 text-muted-foreground"
                      >
                        <span className="font-medium text-foreground">
                          • {it.serviceTitle}
                          {it.subServiceTitles && it.subServiceTitles.length > 0
                            ? ` (${it.subServiceTitles.join("، ")})`
                            : ""}
                        </span>
                        {it.staffName && (
                          <Badge variant="outline" className="text-[10px]">
                            {it.staffName}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>

                  {row.preferredDates.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border bg-primary/5 p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-primary">
                        <Clock className="size-3.5" />
                        تاریخ‌ها و شیفت‌های پیشنهادی مراجع:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {row.preferredDates.map((pd, idx) => (
                          <div
                            key={idx}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-background px-2.5 py-1 text-[11px]"
                          >
                            <span className="font-mono font-bold text-foreground">
                              {pd.jalaliDate}
                            </span>
                            <span className="text-muted-foreground">
                              ({pd.shifts.map((s) => SHIFT_LABELS[s]).join(" / ")})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {row.notes && (
                    <div className="rounded-lg border border-dashed p-2.5 text-muted-foreground">
                      <strong className="text-foreground">توضیحات مراجع: </strong>
                      {row.notes}
                    </div>
                  )}

                  {row.secretaryNote && (
                    <div className="rounded-lg bg-muted/40 p-2.5 text-muted-foreground">
                      <strong className="text-foreground">یادداشت منشی: </strong>
                      {row.secretaryNote}
                    </div>
                  )}

                  {/* تاریخچه تماس‌های قبلی (برای هماهنگی شیفت صبح و عصر) */}
                  {row.contactLogs.length > 1 && (
                    <div className="space-y-1 rounded-lg border bg-muted/20 p-2.5 text-[11px]">
                      <div className="flex items-center gap-1 font-semibold text-muted-foreground">
                        <History className="size-3" />
                        سوابق تماس ({row.contactLogs.length.toLocaleString("fa-IR")} مورد):
                      </div>
                      {row.contactLogs.slice(0, 3).map((lg, i) => (
                        <div
                          key={i}
                          className="flex flex-wrap items-center justify-between gap-1 text-muted-foreground"
                        >
                          <span>
                            • {CONTACT_OUTCOME_META[lg.outcome]?.label || lg.outcome} (
                            {lg.byName})
                          </span>
                          <span className="font-mono text-[10px]">
                            {formatJalali(new Date(lg.at))} - {formatTimeTehran(lg.at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.clientId ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        nativeButton={false}
                        className="h-8 gap-1.5 rounded-lg text-xs"
                        render={
                          <Link href={`/clinic-dashboard/clients/${row.clientId}`} />
                        }
                      >
                        <FolderOpen className="size-3.5" />
                        مشاهده پرونده
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isPending}
                        onClick={() => openCreateClientModal(row)}
                        className="h-8 gap-1.5 rounded-lg text-xs"
                      >
                        <UserPlus className="size-3.5" />
                        تشکیل پرونده
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      nativeButton={false}
                      className="h-8 gap-1.5 rounded-lg text-xs"
                      render={<Link href={calendarHref} />}
                    >
                      <CalendarPlus className="size-3.5" />
                      ثبت در تقویم
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg text-xs"
                      onClick={() => openEditDialog(row)}
                    >
                      <MessageSquareText className="size-3.5" />
                      ثبت تماس / وضعیت
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label="حذف درخواست"
                    onClick={() => setDeletingRow(row)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* دکمه شناور + در پایین سمت چپ برای ثبت دستی درخواست (ادمین پیج / پذیرش) */}
      <Button
        type="button"
        onClick={openManualModal}
        aria-label="ثبت دستی درخواست در صف انتظار"
        className="fixed bottom-6 left-6 z-40 size-14 rounded-full shadow-lg transition-transform hover:scale-105"
      >
        <Plus className="size-6" />
      </Button>

      {/* مودال ثبت دستی درخواست در صف انتظار */}
      <ResponsiveDialog
        open={manualOpen}
        onOpenChange={(open) => !isPending && setManualOpen(open)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-xl" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <Plus className="size-4 text-primary" />
              ثبت دستی درخواست در صف نوبت‌دهی
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              برای ثبت درخواست مراجعین از اینستاگرام، تلگرام، بله یا تماس تلفنی جهت پیگیری توسط منشی.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleCreateManualSubmit} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-5">
                <FieldGroup>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="m-fullname">
                        نام و نام خانوادگی مراجع *
                      </FieldLabel>
                      <Input
                        id="m-fullname"
                        required
                        placeholder="مثلاً: سارا محمدی"
                        value={mFullName}
                        onChange={(e) => setMFullName(e.target.value)}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="m-phone">شماره تماس *</FieldLabel>
                      <MobileNumberInput
                        id="m-phone"
                        value={mPhone}
                        onValueChange={(val: string) => setMPhone(val)}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="m-channel">کانال درخواست *</FieldLabel>
                      <Select
                        value={mChannel}
                        onValueChange={(v) =>
                          setMChannel((v as BookingChannel) || "MANUAL")
                        }
                      >
                        <SelectTrigger id="m-channel" className="w-full">
                          <SelectValue>
                            {CHANNEL_META[mChannel].label}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(CHANNEL_META) as BookingChannel[]).map(
                            (ch) => (
                              <SelectItem key={ch} value={ch}>
                                {CHANNEL_META[ch].label}
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="m-gender">جنسیت (اختیاری)</FieldLabel>
                      <Select
                        value={mGender}
                        items={[
                          { value: "NONE", label: "انتخاب کنید" },
                          { value: "FEMALE", label: "خانم" },
                          { value: "MALE", label: "آقا" },
                        ]}
                        onValueChange={(v) => setMGender(v || "NONE")}
                      >
                        <SelectTrigger id="m-gender" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">انتخاب کنید</SelectItem>
                          <SelectItem value="FEMALE">خانم</SelectItem>
                          <SelectItem value="MALE">آقا</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="m-service">خدمت درخواستی *</FieldLabel>
                      <Select
                        value={mServiceId}
                        onValueChange={(v) => {
                          setMServiceId(v || "");
                          setMSubServiceIds([]);
                        }}
                      >
                        <SelectTrigger id="m-service" className="w-full">
                          <SelectValue>
                            {selectedManualService?.title || "انتخاب خدمت"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {services.map((srv) => (
                            <SelectItem key={srv.id} value={srv.id}>
                              {srv.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="m-staff">پرسنل مدنظر</FieldLabel>
                      <Select
                        value={mStaffId}
                        onValueChange={(v) => setMStaffId(v || "ANY")}
                      >
                        <SelectTrigger id="m-staff" className="w-full">
                          <SelectValue>
                            {mStaffId === "ANY"
                              ? "فرقی ندارد"
                              : staffList.find((s) => s.id === mStaffId)
                                  ?.fullName || "فرقی ندارد"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ANY">فرقی ندارد</SelectItem>
                          {staffList.map((st) => (
                            <SelectItem key={st.id} value={st.id}>
                              {st.fullName} ({st.jobTitle})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>

                  {selectedManualService &&
                    selectedManualService.subServices.length > 0 && (
                      <Field>
                        <FieldLabel>زیرخدمات (اختیاری)</FieldLabel>
                        <div className="grid max-h-32 grid-cols-1 gap-2 overflow-y-auto rounded-xl border p-2.5 sm:grid-cols-2">
                          {selectedManualService.subServices.map((sub) => {
                            const checked = mSubServiceIds.includes(sub.id);
                            return (
                              <label
                                key={sub.id}
                                className={cn(
                                  "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs",
                                  checked
                                    ? "border-primary bg-primary/10 font-medium text-primary"
                                    : "bg-background"
                                )}
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() =>
                                    setMSubServiceIds((prev) =>
                                      prev.includes(sub.id)
                                        ? prev.filter((id) => id !== sub.id)
                                        : [...prev, sub.id]
                                    )
                                  }
                                />
                                <span className="truncate">{sub.title}</span>
                              </label>
                            );
                          })}
                        </div>
                      </Field>
                    )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="m-date">
                        تاریخ پیشنهادی (شمسی - اختیاری)
                      </FieldLabel>
                      <Input
                        id="m-date"
                        dir="ltr"
                        className="font-mono"
                        placeholder="1405/10/05"
                        value={mDateText}
                        onChange={(e) =>
                          setMDateText(normalizePersianDigits(e.target.value))
                        }
                      />
                    </Field>

                    <Field>
                      <FieldLabel>شیفت پیشنهادی</FieldLabel>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {availableManualShifts.map((sh) => {
                          const active = mShifts.includes(sh);
                          return (
                            <button
                              key={sh}
                              type="button"
                              onClick={() => toggleManualShift(sh)}
                              className={cn(
                                "h-9 rounded-lg border px-3 text-xs font-semibold transition-colors",
                                active
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-background text-muted-foreground"
                              )}
                            >
                              {SHIFT_LABELS[sh]}
                            </button>
                          );
                        })}
                      </div>
                    </Field>
                  </div>

                  <Field data-invalid={isMNationalIdInvalid || undefined}>
                    <FieldLabel htmlFor="m-natid">کد ملی (اختیاری)</FieldLabel>
                    <Input
                      id="m-natid"
                      dir="ltr"
                      maxLength={10}
                      inputMode="numeric"
                      className="font-mono"
                      placeholder="۱۰ رقم کد ملی"
                      aria-invalid={isMNationalIdInvalid}
                      value={mNationalId}
                      onChange={(e) =>
                        setMNationalId(normalizePersianDigits(e.target.value))
                      }
                    />
                    {isMNationalIdInvalid && (
                      <FieldError>کد ملی وارد شده معتبر نیست.</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="m-notes">توضیحات</FieldLabel>
                    <Textarea
                      id="m-notes"
                      rows={2}
                      placeholder="مثلاً: در دایرکت اینستاگرام پیام داد، برای هفته آینده نوبت می‌خواهد..."
                      value={mNotes}
                      onChange={(e) => setMNotes(e.target.value)}
                    />
                  </Field>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setManualOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button
                type="submit"
                disabled={isPending || isMNationalIdInvalid || !mServiceId}
                className="w-full gap-1.5 sm:w-auto"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                {isPending ? "در حال ثبت..." : "ثبت در صف انتظار"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* مودال بررسی و ویرایش اطلاعات پیش از تشکیل پرونده */}
      <ResponsiveDialog
        open={Boolean(clientModalRow)}
        onOpenChange={(open) => !isPending && !open && setClientModalRow(null)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-lg" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <UserPlus className="size-4 text-primary" />
              بررسی و تشکیل پرونده مراجع
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              اطلاعات ثبت‌شده توسط مراجع را بررسی یا در صورت نیاز اصلاح کرده و سپس پرونده را ثبت کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleConfirmCreateClient} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-5">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="cf-fullname">
                      نام و نام خانوادگی *
                    </FieldLabel>
                    <Input
                      id="cf-fullname"
                      value={cfFullName}
                      onChange={(e) => setCfFullName(e.target.value)}
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="cf-phone">شماره تماس *</FieldLabel>
                    <MobileNumberInput
                      id="cf-phone"
                      value={cfPhone}
                      onValueChange={(val: string) => setCfPhone(val)}
                    />
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="cf-gender">جنسیت</FieldLabel>
                      <Select
                        value={cfGender}
                        items={[
                          { value: "NONE", label: "انتخاب کنید" },
                          { value: "FEMALE", label: "خانم" },
                          { value: "MALE", label: "آقا" },
                        ]}
                        onValueChange={(v) => setCfGender(v || "NONE")}
                      >
                        <SelectTrigger id="cf-gender" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">انتخاب کنید</SelectItem>
                          <SelectItem value="FEMALE">خانم</SelectItem>
                          <SelectItem value="MALE">آقا</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="cf-birth">تاریخ تولد (شمسی)</FieldLabel>
                      <Input
                        id="cf-birth"
                        dir="ltr"
                        className="font-mono"
                        placeholder="1375/05/12"
                        value={cfBirthDate}
                        onChange={(e) =>
                          setCfBirthDate(normalizePersianDigits(e.target.value))
                        }
                      />
                      <FieldDescription className="text-[11px]">
                        فرمت: سال/ماه/روز
                      </FieldDescription>
                    </Field>
                  </div>

                  <Field data-invalid={isCfNationalIdInvalid || undefined}>
                    <FieldLabel htmlFor="cf-natid">کد ملی (اختیاری)</FieldLabel>
                    <Input
                      id="cf-natid"
                      dir="ltr"
                      maxLength={10}
                      inputMode="numeric"
                      className="font-mono"
                      placeholder="۱۰ رقم کد ملی"
                      aria-invalid={isCfNationalIdInvalid}
                      value={cfNationalId}
                      onChange={(e) =>
                        setCfNationalId(normalizePersianDigits(e.target.value))
                      }
                    />
                    {isCfNationalIdInvalid && (
                      <FieldError>کد ملی وارد شده معتبر نیست.</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="cf-notes">توضیحات پرونده</FieldLabel>
                    <Textarea
                      id="cf-notes"
                      rows={2}
                      value={cfNotes}
                      onChange={(e) => setCfNotes(e.target.value)}
                    />
                  </Field>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setClientModalRow(null)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button
                type="submit"
                disabled={isPending || isCfNationalIdInvalid}
                className="w-full gap-1.5 sm:w-auto"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <UserPlus className="size-4" />
                )}
                {isPending ? "در حال ثبت..." : "تایید و تشکیل پرونده"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* مودال ثبت تماس و تغییر وضعیت */}
      <ResponsiveDialog
        open={Boolean(editingRow)}
        onOpenChange={(open) => !open && setEditingRow(null)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-md" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              ثبت تماس و وضعیت — {editingRow?.fullName}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              نتیجه تماس و وضعیت پیگیری را ثبت کنید تا منشی شیفت بعدی در جریان باشد.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSaveEdit} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-5">
                <FieldGroup>
                  <Field>
                    <FieldLabel>وضعیت درخواست</FieldLabel>
                    <Select
                      value={editStatus}
                      onValueChange={(v) =>
                        setEditStatus(
                          (v as BookingRequestRow["status"]) || "PENDING"
                        )
                      }
                    >
                      <SelectTrigger className="w-full bg-background">
                        <SelectValue>
                          {STATUS_META[editStatus].label}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PENDING">در انتظار بررسی</SelectItem>
                        <SelectItem value="CONTACTED">تماس گرفته شد</SelectItem>
                        <SelectItem value="SCHEDULED">نوبت ثبت شد</SelectItem>
                        <SelectItem value="CANCELED">لغو شده</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>

                  {editStatus === "CONTACTED" && (
                    <Field>
                      <FieldLabel>نتیجه تماس</FieldLabel>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          Object.keys(CONTACT_OUTCOME_META) as ContactOutcome[]
                        ).map((key) => {
                          const active = editOutcome === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setEditOutcome(key)}
                              className={cn(
                                "rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                                active
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-background text-muted-foreground hover:border-primary/40"
                              )}
                            >
                              {CONTACT_OUTCOME_META[key].label}
                            </button>
                          );
                        })}
                      </div>
                    </Field>
                  )}

                  <Field>
                    <FieldLabel htmlFor="sec-note">یادداشت منشی</FieldLabel>
                    <Textarea
                      id="sec-note"
                      rows={3}
                      placeholder="مثلاً: صبح تماس گرفته شد جواب ندادند، شیفت عصر مجدد تماس بگیرد..."
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                    />
                  </Field>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setEditingRow(null)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button
                type="submit"
                disabled={isPending}
                className="w-full gap-1.5 sm:w-auto"
              >
                <CheckCircle2 className="size-4" />
                {isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* مودال تایید حذف درخواست */}
      <ResponsiveDialog
        open={Boolean(deletingRow)}
        onOpenChange={(open) => !open && setDeletingRow(null)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-md" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>حذف درخواست نوبت‌دهی</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              آیا از حذف درخواست <strong>{deletingRow?.fullName}</strong> مطمئن هستید؟
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="gap-2">
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDeletingRow(null)}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleConfirmDelete}
              className="w-full sm:w-auto"
            >
              تایید و حذف
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
