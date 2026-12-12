import { TicketPriority, TicketStatus } from "@prisma/client";

export const TICKET_DEPARTMENTS = [
  { value: "TECHNICAL", label: "پشتیبانی فنی و باگ" },
  { value: "BILLING", label: "مالی، اشتراک و فاکتور" },
  { value: "SMS", label: "پنل پیامک و خطوط" },
  { value: "FEATURE", label: "پیشنهاد و امکانات جدید" },
  { value: "OTHER", label: "سایر موارد" },
] as const;

export const TICKET_STATUS_META: Record<
  TicketStatus,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    badgeClass: string;
  }
> = {
  OPEN: {
    label: "باز (جدید)",
    variant: "default",
    badgeClass:
      "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  },
  PENDING_ADMIN: {
    label: "در انتظار پاسخ پشتیبانی",
    variant: "secondary",
    badgeClass:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  ANSWERED: {
    label: "پاسخ داده شده",
    variant: "outline",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  CLOSED: {
    label: "بسته شده",
    variant: "secondary",
    badgeClass:
      "bg-muted text-muted-foreground border-border",
  },
};

export const TICKET_PRIORITY_META: Record<
  TicketPriority,
  {
    label: string;
    badgeClass: string;
  }
> = {
  LOW: {
    label: "کم",
    badgeClass: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
  },
  MEDIUM: {
    label: "متوسط",
    badgeClass: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  },
  HIGH: {
    label: "زیاد",
    badgeClass: "bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/20",
  },
  URGENT: {
    label: "فوری",
    badgeClass: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20",
  },
};

export function getDepartmentLabel(value: string): string {
  return (
    TICKET_DEPARTMENTS.find((d) => d.value === value)?.label || value || "عمومی"
  );
}

export function getStatusFilterLabel(value: string): string {
  if (!value || value === "ALL") return "همه وضعیت‌ها";
  return TICKET_STATUS_META[value as TicketStatus]?.label || "همه وضعیت‌ها";
}

export function getPriorityFilterLabel(value: string): string {
  if (!value || value === "ALL") return "همه اولویت‌ها";
  return TICKET_PRIORITY_META[value as TicketPriority]?.label || "همه اولویت‌ها";
}
