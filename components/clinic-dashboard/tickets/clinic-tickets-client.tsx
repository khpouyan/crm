"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TicketPriority, TicketStatus } from "@prisma/client";
import {
  CheckCircle2,
  ChevronLeft,
  Clock,
  LifeBuoy,
  MessageSquare,
  Plus,
  Search,
  Send,
  User,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toastManager } from "@/components/ui/toast";
import {
  getDepartmentLabel,
  getPriorityFilterLabel,
  getStatusFilterLabel,
  TICKET_DEPARTMENTS,
  TICKET_PRIORITY_META,
  TICKET_STATUS_META,
} from "@/lib/tickets/constants";
import { createClinicTicketAction } from "@/app/clinic-dashboard/(dashboard)/tickets/actions";

export interface ClinicTicketListItem {
  id: string;
  subject: string;
  department: string;
  priority: TicketPriority;
  status: TicketStatus;
  creatorName: string;
  creatorJobTitle: string | null;
  messagesCount: number;
  createdAt: string;
  updatedAt: string;
}

interface ClinicTicketsClientProps {
  tickets: ClinicTicketListItem[];
  counts: {
    total: number;
    open: number;
    answered: number;
    closed: number;
  };
  initialSearch: string;
  initialStatus: string;
}

const STATUS_ACCENT_BORDER: Record<TicketStatus, string> = {
  OPEN: "border-s-4 border-s-blue-500",
  PENDING_ADMIN: "border-s-4 border-s-amber-500",
  ANSWERED: "border-s-4 border-s-emerald-500",
  CLOSED: "border-s-4 border-s-muted-foreground/40",
};

function formatPersianDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ClinicTicketsClient({
  tickets,
  counts,
  initialSearch,
  initialStatus,
}: ClinicTicketsClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState(initialSearch);
  const [statusFilter, setStatusFilter] = React.useState(initialStatus);

  // New Ticket Dialog State
  const [openNewDialog, setOpenNewDialog] = React.useState(false);
  const [subject, setSubject] = React.useState("");
  const [department, setDepartment] = React.useState<string>("TECHNICAL");
  const [priority, setPriority] = React.useState<TicketPriority>("MEDIUM");
  const [body, setBody] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  function applyFilters(nextSearch: string, nextStatus: string) {
    const params = new URLSearchParams();
    if (nextSearch.trim()) params.set("q", nextSearch.trim());
    if (nextStatus && nextStatus !== "ALL") params.set("status", nextStatus);
    const query = params.toString();
    router.push(query ? `/clinic-dashboard/tickets?${query}` : "/clinic-dashboard/tickets");
    router.refresh();
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters(search, statusFilter);
  }

  function handleStatusChange(val: string | null) {
    const next = val || "ALL";
    setStatusFilter(next);
    applyFilters(search, next);
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
      const res = await createClinicTicketAction({
        subject,
        department,
        priority,
        body,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت تیکت",
          description: res.error || "لطفاً اطلاعات را بررسی کنید.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تیکت پشتیبانی ثبت شد",
        description: "تیم پشتیبانی کلینیتو در کوتاه‌ترین زمان پاسخ خواهد داد.",
      });

      setOpenNewDialog(false);
      setSubject("");
      setDepartment("TECHNICAL");
      setPriority("MEDIUM");
      setBody("");

      if (res.ticketId) {
        router.push(`/clinic-dashboard/tickets/${res.ticketId}`);
      }
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const statCards = [
    {
      key: "ALL",
      label: "کل تیکت‌ها",
      subtitle: "همه درخواست‌ها",
      value: counts.total,
      icon: MessageSquare,
      borderClass: "border-s-4 border-s-primary",
      iconWrapClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
    },
    {
      key: "PENDING_ADMIN",
      label: "در انتظار پاسخ",
      subtitle: "نیازمند بررسی",
      value: counts.open,
      icon: Clock,
      borderClass: "border-s-4 border-s-amber-500",
      iconWrapClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      valueClass: "text-amber-600 dark:text-amber-400",
    },
    {
      key: "ANSWERED",
      label: "پاسخ داده شده",
      subtitle: "پاسخ ثبت‌شده",
      value: counts.answered,
      icon: CheckCircle2,
      borderClass: "border-s-4 border-s-emerald-500",
      iconWrapClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      valueClass: "text-emerald-600 dark:text-emerald-400",
    },
    {
      key: "CLOSED",
      label: "بسته شده",
      subtitle: "تکمیل‌شده",
      value: counts.closed,
      icon: XCircle,
      borderClass: "border-s-4 border-s-muted-foreground/40",
      iconWrapClass: "bg-muted text-muted-foreground",
      valueClass: "text-muted-foreground",
    },
  ] as const;

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden" dir="rtl">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight md:text-2xl">
            <LifeBuoy className="size-6 shrink-0 text-primary" />
            پشتیبانی و تیکت‌ها
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ارسال درخواست پشتیبانی، پیگیری مشکلات فنی، مالی و پنل پیامک با تیم کلینیتو
          </p>
        </div>

        <Button
          onClick={() => setOpenNewDialog(true)}
          className="h-10 w-full shrink-0 sm:w-auto"
        >
          <Plus className="me-1.5 size-4" />
          ثبت تیکت جدید
        </Button>
      </div>

      {/* Summary Status Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => {
          const IconComponent = card.icon;
          const isSelected = statusFilter === card.key;

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleStatusChange(card.key)}
              className="group w-full rounded-xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card
                className={`h-full overflow-hidden transition-all duration-150 hover:border-primary/40 hover:bg-accent/30 hover:shadow-sm ${card.borderClass} ${
                  isSelected ? "border-primary/60 bg-accent/40 ring-1 ring-primary/30" : ""
                }`}
              >
                <CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-xs font-medium text-muted-foreground group-hover:text-foreground">
                      {card.label}
                    </p>
                    <p className={`text-2xl font-bold tabular-nums leading-tight ${card.valueClass}`}>
                      {card.value.toLocaleString("fa-IR")}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground/80">
                      {card.subtitle}
                    </p>
                  </div>
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105 ${card.iconWrapClass}`}
                  >
                    <IconComponent className="size-5" />
                  </div>
                </CardContent>
              </Card>
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <label htmlFor="clinic-ticket-search" className="sr-only">
                جستجو در تیکت‌ها
              </label>
              <Input
                id="clinic-ticket-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در موضوع، کد تیکت یا نام ثبت‌کننده..."
                className="h-10 ps-9"
              />
            </div>
            <Button type="submit" variant="secondary" className="h-10 w-full sm:w-auto">
              جستجو
            </Button>
          </form>

          <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
            <span className="text-xs text-muted-foreground">وضعیت:</span>
            <Select value={statusFilter} onValueChange={handleStatusChange}>
              <SelectTrigger className="h-10 flex-1 sm:w-48 sm:flex-initial">
                <SelectValue>{getStatusFilterLabel(statusFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">همه وضعیت‌ها</SelectItem>
                <SelectItem value="OPEN">باز (جدید)</SelectItem>
                <SelectItem value="PENDING_ADMIN">در انتظار پاسخ پشتیبانی</SelectItem>
                <SelectItem value="ANSWERED">پاسخ داده شده</SelectItem>
                <SelectItem value="CLOSED">بسته شده</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tickets List */}
      {tickets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              <LifeBuoy className="size-7" />
            </div>
            <h3 className="mt-4 text-base font-semibold">
              هنوز تیکتی ثبت نشده است
            </h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              در صورت نیاز به راهنمایی فنی، تغییر پلن، شارژ پیامک یا گزارش مشکل، تیکت جدید ثبت کنید.
            </p>
            <Button onClick={() => setOpenNewDialog(true)} className="mt-4 h-10">
              <Plus className="me-1.5 size-4" />
              ثبت اولین تیکت
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const statusMeta = TICKET_STATUS_META[ticket.status];
            const priorityMeta = TICKET_PRIORITY_META[ticket.priority];

            return (
              <Link
                key={ticket.id}
                href={`/clinic-dashboard/tickets/${ticket.id}`}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card
                  className={`overflow-hidden transition-all duration-150 hover:border-primary/40 hover:bg-accent/30 hover:shadow-sm ${STATUS_ACCENT_BORDER[ticket.status]}`}
                >
                  <CardContent className="flex flex-col gap-3.5 p-4 md:flex-row md:items-center md:justify-between md:gap-6">
                    <div className="min-w-0 flex-1 space-y-2">
                      <h3 className="line-clamp-2 text-base font-semibold leading-snug text-foreground group-hover:text-primary md:line-clamp-1">
                        {ticket.subject}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <User className="size-3.5 shrink-0 text-muted-foreground/80" />
                          <span>ثبت‌کننده:</span>
                          <strong className="font-medium text-foreground">
                            {ticket.creatorName}
                          </strong>
                          {ticket.creatorJobTitle ? ` (${ticket.creatorJobTitle})` : ""}
                        </span>

                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <MessageSquare className="size-3.5 shrink-0 text-muted-foreground/80" />
                          <span>{ticket.messagesCount.toLocaleString("fa-IR")} پیام</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5 border-t pt-3 md:ms-auto md:items-end md:border-t-0 md:pt-0">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                          #{ticket.id.slice(0, 8)}
                        </span>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-medium ${priorityMeta.badgeClass}`}
                        >
                          اولویت: {priorityMeta.label}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px] font-normal">
                          {getDepartmentLabel(ticket.department)}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground md:justify-end">
                        <span>آخرین بروزرسانی:</span>
                        <span className="font-medium tabular-nums text-foreground">
                          {formatPersianDateTime(ticket.updatedAt)}
                        </span>
                        <ChevronLeft className="hidden size-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary md:inline-block" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Create Ticket ResponsiveDialog */}
      <ResponsiveDialog
        open={openNewDialog}
        onOpenChange={setOpenNewDialog}
        drawerPosition="bottom"
      >
        <ResponsiveDialogContent dir="rtl" className="text-start sm:max-w-lg">
          <form onSubmit={handleCreateTicket} dir="rtl">
            <ResponsiveDialogHeader className="text-start">
              <ResponsiveDialogTitle className="text-start">
                ثبت تیکت پشتیبانی جدید
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription className="text-start">
                جزئیات درخواست یا مشکل خود را وارد کنید تا کارشناسان پشتیبانی بررسی کنند.
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>

            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto text-start">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="ticket-subject">عنوان تیکت *</FieldLabel>
                  <Input
                    id="ticket-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="مثلاً: راهنمایی درباره اتصال درگاه یا پیامک نوبت"
                    required
                  />
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="ticket-department">بخش مربوطه *</FieldLabel>
                    <Select
                      value={department}
                      onValueChange={(v) => setDepartment(v || "TECHNICAL")}
                    >
                      <SelectTrigger id="ticket-department">
                        <SelectValue>{getDepartmentLabel(department)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {TICKET_DEPARTMENTS.map((dept) => (
                          <SelectItem key={dept.value} value={dept.value}>
                            {dept.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="ticket-priority">اولویت *</FieldLabel>
                    <Select
                      value={priority}
                      onValueChange={(v) =>
                        setPriority((v as TicketPriority) || "MEDIUM")
                      }
                    >
                      <SelectTrigger id="ticket-priority">
                        <SelectValue>{getPriorityFilterLabel(priority)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOW">کم</SelectItem>
                        <SelectItem value="MEDIUM">متوسط</SelectItem>
                        <SelectItem value="HIGH">زیاد</SelectItem>
                        <SelectItem value="URGENT">فوری</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="ticket-body">شرح کامل درخواست *</FieldLabel>
                  <Textarea
                    id="ticket-body"
                    rows={5}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="توضیحات کامل، نام بخش یا شماره موبایل/پرونده مرتبط را بنویسید..."
                    required
                  />
                  <FieldDescription>
                    هرچه توضیحات دقیق‌تر باشد، پاسخ‌گویی سریع‌تر انجام می‌شود.
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                <Send className="me-1.5 size-4" />
                {submitting ? "در حال ارسال..." : "ارسال تیکت"}
              </Button>
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenNewDialog(false)}
                  disabled={submitting}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
