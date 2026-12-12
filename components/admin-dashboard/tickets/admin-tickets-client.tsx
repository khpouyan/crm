"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TicketPriority, TicketStatus } from "@prisma/client";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  LifeBuoy,
  MessageSquare,
  Search,
  User,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getDepartmentLabel,
  getPriorityFilterLabel,
  getStatusFilterLabel,
  TICKET_PRIORITY_META,
  TICKET_STATUS_META,
} from "@/lib/tickets/constants";

export interface AdminTicketRow {
  id: string;
  subject: string;
  department: string;
  priority: TicketPriority;
  status: TicketStatus;
  clinicId: string;
  clinicName: string;
  clinicSubdomain: string;
  clinicPlanName: string;
  creatorName: string;
  creatorPhone: string | null;
  messagesCount: number;
  createdAt: string;
  updatedAt: string;
}

interface AdminTicketsClientProps {
  tickets: AdminTicketRow[];
  counts: {
    total: number;
    needsReply: number;
    answered: number;
    closed: number;
  };
  initialSearch: string;
  initialStatus: string;
  initialPriority: string;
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

export function AdminTicketsClient({
  tickets,
  counts,
  initialSearch,
  initialStatus,
  initialPriority,
}: AdminTicketsClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState(initialSearch);
  const [statusFilter, setStatusFilter] = React.useState(initialStatus);
  const [priorityFilter, setPriorityFilter] = React.useState(initialPriority);

  function pushFilters(nextQ: string, nextStatus: string, nextPriority: string) {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextStatus && nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextPriority && nextPriority !== "ALL") params.set("priority", nextPriority);

    const qs = params.toString();
    router.push(qs ? `/admin-dashboard/tickets?${qs}` : "/admin-dashboard/tickets");
    router.refresh();
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    pushFilters(search, statusFilter, priorityFilter);
  }

  function handleSelectStatus(nextStatus: string) {
    setStatusFilter(nextStatus);
    pushFilters(search, nextStatus, priorityFilter);
  }

  const statCards = [
    {
      key: "ALL",
      label: "کل تیکت‌ها",
      subtitle: "همه کلینیک‌ها",
      value: counts.total,
      icon: MessageSquare,
      borderClass: "border-s-4 border-s-primary",
      iconWrapClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
    },
    {
      key: "PENDING_ADMIN",
      label: "نیازمند پاسخ ادمین",
      subtitle: "در انتظار پاسخ‌گویی",
      value: counts.needsReply,
      icon: AlertCircle,
      borderClass: "border-s-4 border-s-amber-500",
      iconWrapClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      valueClass: "text-amber-600 dark:text-amber-400",
    },
    {
      key: "ANSWERED",
      label: "پاسخ داده شده",
      subtitle: "پاسخ ارسال‌شده",
      value: counts.answered,
      icon: CheckCircle2,
      borderClass: "border-s-4 border-s-emerald-500",
      iconWrapClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      valueClass: "text-emerald-600 dark:text-emerald-400",
    },
    {
      key: "CLOSED",
      label: "بسته شده",
      subtitle: "بایگانی‌شده",
      value: counts.closed,
      icon: XCircle,
      borderClass: "border-s-4 border-s-muted-foreground/40",
      iconWrapClass: "bg-muted text-muted-foreground",
      valueClass: "text-muted-foreground",
    },
  ] as const;

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden" dir="rtl">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight md:text-2xl">
          <LifeBuoy className="size-6 shrink-0 text-primary" />
          مرکز پشتیبانی و تیکت‌های کلینیک‌ها
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          مشاهده، اولویت‌بندی و پاسخ‌گویی به درخواست‌های ثبت‌شده توسط کلینیک‌ها
        </p>
      </div>

      {/* KPI Status Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => {
          const IconComponent = card.icon;
          const isSelected = statusFilter === card.key;

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleSelectStatus(card.key)}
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

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <form
            onSubmit={handleSearch}
            className="flex flex-1 flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <label htmlFor="admin-ticket-search" className="sr-only">
                جستجو در تیکت‌های کلینیک‌ها
              </label>
              <Input
                id="admin-ticket-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو بر اساس نام کلینیک، ساب‌دامین، عنوان یا کد تیکت..."
                className="h-10 ps-9"
              />
            </div>
            <Button type="submit" variant="secondary" className="h-10 w-full sm:w-auto">
              جستجو
            </Button>
          </form>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <span className="sr-only">فیلتر وضعیت</span>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                const next = v || "ALL";
                handleSelectStatus(next);
              }}
            >
              <SelectTrigger className="h-10 w-full sm:w-44">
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

            <span className="sr-only">فیلتر اولویت</span>
            <Select
              value={priorityFilter}
              onValueChange={(v) => {
                const next = v || "ALL";
                setPriorityFilter(next);
                pushFilters(search, statusFilter, next);
              }}
            >
              <SelectTrigger className="h-10 w-full sm:w-36">
                <SelectValue>{getPriorityFilterLabel(priorityFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">همه اولویت‌ها</SelectItem>
                <SelectItem value="URGENT">فوری</SelectItem>
                <SelectItem value="HIGH">زیاد</SelectItem>
                <SelectItem value="MEDIUM">متوسط</SelectItem>
                <SelectItem value="LOW">کم</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tickets List */}
      {tickets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            تیکتی مطابق با فیلترهای انتخاب‌شده یافت نشد.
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
                href={`/admin-dashboard/tickets/${ticket.id}`}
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
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <Building2 className="size-3.5 shrink-0 text-primary" />
                          <span>{ticket.clinicName}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({ticket.clinicSubdomain})
                          </span>
                        </span>

                        <Badge variant="outline" className="h-5 px-2 text-[11px] font-normal">
                          پلن: {ticket.clinicPlanName}
                        </Badge>

                        <span className="inline-flex items-center gap-1">
                          <User className="size-3.5 shrink-0 text-muted-foreground/80" />
                          <span>فرستنده: {ticket.creatorName}</span>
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
    </div>
  );
}
