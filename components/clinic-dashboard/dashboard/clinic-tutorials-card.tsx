"use client"

import Link from "next/link"
import { ChevronLeft, PlayCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export interface TutorialItem {
  id: number | string
  title: string
  category: string
  href: string
}

export const defaultTutorialsList: TutorialItem[] = [
  { id: 1, title: "گزارش مراجعات", category: "گزارشات", href: "/clinic-dashboard/tutorials" },
  { id: 2, title: "انبار کالا و خدمات", category: "انبار", href: "/clinic-dashboard/tutorials" },
  { id: 3, title: "کمیسیون پرکیس", category: "کمیسیون", href: "/clinic-dashboard/tutorials" },
]

export function ClinicTutorialsCard({
  tutorials = defaultTutorialsList,
  viewAllHref = "/clinic-dashboard/tutorials",
}: {
  tutorials?: TutorialItem[]
  viewAllHref?: string
}) {
  return (
    <Card
      className="flex h-full flex-col justify-between border-border/85 bg-card shadow-2xs"
      dir="rtl"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-border/70 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
            <PlayCircle className="size-4" />
          </div>
          <div className="min-w-0">
            <CardTitle className="text-base font-bold text-foreground">
              آموزش‌ها
            </CardTitle>
            <CardDescription className="mt-0.5 truncate text-xs">
              آخرین ویدیوهای آموزشی
            </CardDescription>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={viewAllHref} />}
          className="h-8 shrink-0 gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>مشاهده همه</span>
          <ChevronLeft className="size-3.5" />
        </Button>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5 pt-4">
        {tutorials.map((tut) => (
          <Link
            key={tut.id}
            href={tut.href}
            className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/20 px-3.5 py-2.5 transition-colors duration-150 hover:border-border hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/15 text-emerald-600 transition-transform duration-150 group-hover:scale-105 dark:bg-emerald-500/20 dark:text-emerald-400">
                <PlayCircle className="size-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="truncate text-xs font-semibold text-foreground sm:text-sm">
                  {tut.title}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <span className="truncate">{tut.category}</span>
                </div>
              </div>
            </div>
            <ChevronLeft className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
