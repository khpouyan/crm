"use client"

import * as React from "react"
import Link from "next/link"
import { AlertTriangle, CheckCircle2, ChevronLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export interface AlertItem {
  id: number | string
  text: string
  href: string
}

export const defaultAlertsList: AlertItem[] = [
  {
    id: 1,
    text: "تعداد کالای آنزیم هیالاز کمتر از حد مجاز است.",
    href: "/clinic-dashboard/inventory/low-stock",
  },
  {
    id: 2,
    text: "تعداد کالای زیتروپتال کمتر از حد مجاز است.",
    href: "/clinic-dashboard/inventory/low-stock",
  },
  {
    id: 3,
    text: "تعداد کالای استایلوکس زیر چشم کمتر از حد مجاز است.",
    href: "/clinic-dashboard/inventory/low-stock",
  },
]

export function ClinicAlertsCard({
  alerts = defaultAlertsList,
  viewAllHref = "/clinic-dashboard/inventory/low-stock",
}: {
  alerts?: AlertItem[]
  viewAllHref?: string
}) {
  return (
    <Card
      className="flex h-full flex-col justify-between border-border/85 bg-card shadow-2xs"
      dir="rtl"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-border/70 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-600/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
            <AlertTriangle className="size-4" />
          </div>
          <div className="min-w-0">
            <CardTitle className="text-base font-bold text-foreground">
              اعلان‌ها
            </CardTitle>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              هشدارهای موجودی و وضعیت انبار
            </p>
          </div>
        </div>
        <Button
          size="sm"
          nativeButton={false}
          render={<Link href={viewAllHref} />}
          className="h-8 shrink-0 rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700 focus-visible:ring-2 focus-visible:ring-ring dark:bg-rose-500 dark:hover:bg-rose-600"
        >
          مشاهده همه
        </Button>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5 pt-4">
        {alerts.length === 0 ? (
          <div className="flex h-full min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
            <CheckCircle2 className="size-7 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2 text-sm font-medium text-foreground">
              هشدار فعالی وجود ندارد
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              موجودی تمام کالاهای کلینیک در محدوده مجاز است.
            </p>
          </div>
        ) : (
          alerts.map((alert) => (
            <Link
              key={alert.id}
              href={alert.href}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/20 px-3.5 py-3 transition-colors duration-150 hover:border-border hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="size-2 shrink-0 rounded-full bg-rose-500" />
                <span className="truncate text-xs font-medium tabular-nums text-foreground transition-colors group-hover:text-rose-600 sm:text-sm dark:group-hover:text-rose-400">
                  {alert.text}
                </span>
              </div>
              <ChevronLeft className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  )
}
