"use client"

import * as React from "react"
import {
  Activity,
  CalendarDays,
  FolderOpen,
  MessageCircle,
} from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/core/utils"

export interface StatItem {
  id: string
  title: string
  cardBg: string
  rowBorderClass: string
  iconBg: string
  dotColor: string
  countColor: string
  rows: { label: string; value: string }[]
}

const iconMap: Record<string, React.ElementType> = {
  records: FolderOpen,
  services: Activity,
  appointments: CalendarDays,
  messages: MessageCircle,
}

export const defaultClinicStats: StatItem[] = [
  {
    id: "records",
    title: "پرونده‌ها",
    cardBg: "border-border/85 bg-card hover:border-border",
    rowBorderClass: "border-border/80 bg-muted/25 hover:bg-muted/45",
    iconBg: "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
    dotColor: "bg-blue-500",
    countColor: "text-blue-700 dark:text-blue-300",
    rows: [
      { label: "دیروز", value: "۶" },
      { label: "امروز", value: "۲" },
    ],
  },
  {
    id: "services",
    title: "سرویس‌ها",
    cardBg: "border-border/85 bg-card hover:border-border",
    rowBorderClass: "border-border/80 bg-muted/25 hover:bg-muted/45",
    iconBg: "bg-emerald-600/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
    dotColor: "bg-emerald-500",
    countColor: "text-emerald-700 dark:text-emerald-300",
    rows: [
      { label: "دیروز", value: "۳۴" },
      { label: "امروز", value: "۱۲" },
    ],
  },
  {
    id: "appointments",
    title: "نوبت‌ها",
    cardBg: "border-border/85 bg-card hover:border-border",
    rowBorderClass: "border-border/80 bg-muted/25 hover:bg-muted/45",
    iconBg: "bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400",
    dotColor: "bg-violet-500",
    countColor: "text-violet-700 dark:text-violet-300",
    rows: [
      { label: "امروز", value: "۱۸" },
      { label: "فردا", value: "۲۵" },
    ],
  },
  {
    id: "messages",
    title: "پیام‌ها",
    cardBg: "border-border/85 bg-card hover:border-border",
    rowBorderClass: "border-border/80 bg-muted/25 hover:bg-muted/45",
    iconBg: "bg-amber-600/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
    dotColor: "bg-amber-500",
    countColor: "text-amber-700 dark:text-amber-300",
    rows: [
      { label: "دیروز", value: "۹" },
      { label: "امروز", value: "۴" },
    ],
  },
]

export function ClinicStatCards({
  stats = defaultClinicStats,
}: {
  stats?: StatItem[]
}) {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      dir="rtl"
    >
      {stats.map((stat) => {
        const Icon = iconMap[stat.id] || FolderOpen
        return (
          <Card
            key={stat.id}
            className={cn(
              "border shadow-2xs transition-colors duration-150",
              stat.cardBg
            )}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/70 pb-3">
              <CardTitle className="text-sm font-bold text-foreground">
                {stat.title}
              </CardTitle>
              <div
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl",
                  stat.iconBg
                )}
              >
                <Icon className="size-4" />
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5 pt-3.5">
              {stat.rows.map((row) => (
                <div
                  key={row.label}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors duration-150",
                    stat.rowBorderClass
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        stat.dotColor
                      )}
                    />
                    <span className="text-xs font-medium text-muted-foreground">
                      {row.label}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "rounded-md border border-border/70 bg-background px-2.5 py-0.5 text-sm font-bold tabular-nums",
                      stat.countColor
                    )}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
