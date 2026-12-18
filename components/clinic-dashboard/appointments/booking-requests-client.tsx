"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  FolderOpen,
  Loader2,
  MessageSquareText,
  Phone,
  Search,
  Trash2,
  User,
  UserPlus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { formatJalali } from "@/lib/localization/jalali";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { isValidNationalId } from "@/lib/localization/national-id";
import {
  createClientFromBookingRequestAction,
  deleteBookingRequestAction,
  updateBookingRequestAction,
} from "@/app/clinic-dashboard/(dashboard)/booking-requests/actions";

export interface BookingRequestRow {
  id: string;
  clientId: string | null;
  clientFileNumber: number | null;
  fullName: string;
  phone: string;
  gender: string | null;
  birthDateJalali: string | null;
  nationalId: string | null;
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
  secretaryNote: string | null;
  createdAtIso: string;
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

const SHIFT_LABELS: Record<"MORNING" | "AFTERNOON" | "NIGHT", string> = {
  MORNING: "صبح",
  AFTERNOON: "عصر",
  NIGHT: "شب",
};

export function BookingRequestsClient({
  clinicName,
  initialRequests,
}: {
  clinicName: string;
  initialRequests: BookingRequestRow[];
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [isPending, startTransition] = React.useTransition();

  // مودال بررسی و ویرایش پیش از تشکیل پرونده
  const [clientModalRow, setClientModalRow] =
    React.useState<BookingRequestRow | null>(null);
  const [cfFullName, setCfFullName] = React.useState("");
  const [cfPhone, setCfPhone] = React.useState("");
  const [cfGender, setCfGender] = React.useState("NONE");
  const [cfBirthDate, setCfBirthDate] = React.useState("");
  const [cfNationalId, setCfNationalId] = React.useState("");
  const [cfNotes, setCfNotes] = React.useState("");

  const [editingRow, setEditingRow] = React.useState<BookingRequestRow | null>(
    null
  );
  const [editStatus, setEditStatus] =
    React.useState<BookingRequestRow["status"]>("PENDING");
  const [editNote, setEditNote] = React.useState("");

  const [deletingRow, setDeletingRow] =
    React.useState<BookingRequestRow | null>(null);

  const normalizedCfNatId = normalizePersianDigits(cfNationalId)
    .replace(/\D/g, "")
    .trim();
  const isCfNationalIdInvalid =
    normalizedCfNatId !== "" && !isValidNationalId(normalizedCfNatId);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialRequests.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.phone.includes(q) ||
        r.requestedItems.some((it) =>
          it.serviceTitle.toLowerCase().includes(q)
        )
      );
    });
  }, [initialRequests, search, statusFilter]);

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
    setEditNote(row.secretaryNote || "");
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingRow) return;
    startTransition(async () => {
      const res = await updateBookingRequestAction({
        id: editingRow.id,
        status: editStatus,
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

  return (
    <div className="space-y-6 p-4 md:p-0" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            در انتظار نوبت‌دهی
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            درخواست‌های ثبت‌شده توسط مراجعین برای هماهنگی و رزرو نوبت توسط منشی ({clinicName})
          </p>
        </div>

        <Badge variant="secondary" className="w-fit text-xs tabular-nums">
          {filtered.length.toLocaleString("fa-IR")} درخواست
        </Badge>
      </div>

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
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v || "ALL")}
        >
          <SelectTrigger className="h-10 w-full rounded-xl bg-background sm:w-48">
            <SelectValue>
              {statusFilter === "ALL"
                ? "همه وضعیت‌ها"
                : STATUS_META[statusFilter as BookingRequestRow["status"]]
                    ?.label || "همه وضعیت‌ها"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">همه وضعیت‌ها</SelectItem>
            <SelectItem value="PENDING">در انتظار بررسی</SelectItem>
            <SelectItem value="CONTACTED">تماس گرفته شد</SelectItem>
            <SelectItem value="SCHEDULED">نوبت ثبت شد</SelectItem>
            <SelectItem value="CANCELED">لغو شده</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            هیچ درخواست نوبت‌دهی با این مشخصات یافت نشد.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((row) => {
            const meta = STATUS_META[row.status] || STATUS_META.PENDING;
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
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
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

                    <Badge variant={meta.variant} className="text-[11px]">
                      {meta.label}
                    </Badge>
                  </div>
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
                      وضعیت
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

      {/* مودال تغییر وضعیت و یادداشت منشی */}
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
              مدیریت درخواست {editingRow?.fullName}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              وضعیت پیگیری و یادداشت داخلی پذیرش را ثبت کنید.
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

                  <Field>
                    <FieldLabel htmlFor="sec-note">یادداشت منشی</FieldLabel>
                    <Textarea
                      id="sec-note"
                      rows={3}
                      placeholder="مثلاً: تماس گرفته شد، برای سه‌شنبه ساعت ۱۷ هماهنگ شد..."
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
