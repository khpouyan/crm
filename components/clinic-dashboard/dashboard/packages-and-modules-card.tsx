"use client"

import * as React from "react"
import Link from "next/link"
import {
  Activity,
  Bot,
  HardDrive,
  Headphones,
  MessageSquare,
  Package,
  Percent,
  Plus,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/core/utils"

export interface PackageItem {
  id: string
  title: string
  statusText: string
  badgeText?: string
  colorClass: string
  iconType: "clinic" | "sms" | "storage" | "active" | "inactive" | string
  isActive: boolean
  actionHref: string
}

const iconMap: Record<string, React.ElementType> = {
  clinic: Package,
  sms: MessageSquare,
  storage: HardDrive,
  active: Percent,
  inactive: Bot,
  ai: Bot,
  "ai-assistant": Bot,
  commission: Percent,
  "call-center": Headphones,
  accounting: Activity,
}

const iconBoxMap: Record<string, string> = {
  clinic: "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
  sms: "bg-emerald-600/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
  storage: "bg-sky-600/15 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400",
  active: "bg-emerald-600/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
  inactive: "bg-muted text-muted-foreground",
}

const defaultPackagesList: PackageItem[] = [
  {
    id: "clinic",
    title: "کلینیک",
    statusText: "۸ روز مانده",
    badgeText: "رو به اتمام",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: "clinic",
    isActive: true,
    actionHref: "/clinic-dashboard/packages/clinic",
  },
  {
    id: "sms",
    title: "پیامک",
    statusText: "۱ عدد مانده",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: "sms",
    isActive: true,
    actionHref: "/clinic-dashboard/packages/sms",
  },
  {
    id: "storage",
    title: "فضای ذخیره‌سازی",
    statusText: "۲ گیگابایت مانده",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: "storage",
    isActive: true,
    actionHref: "/clinic-dashboard/packages/storage",
  },
]

const defaultModulesList: PackageItem[] = [
  {
    id: "ai-assistant",
    title: "دستیار هوشمند",
    statusText: "غیرفعال",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: "inactive",
    isActive: false,
    actionHref: "/clinic-dashboard/modules/ai",
  },
  {
    id: "commission",
    title: "کمیسیون و پرکیس",
    statusText: "۲۰۲ روز مانده",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: "active",
    isActive: true,
    actionHref: "/clinic-dashboard/modules/commission",
  },
  {
    id: "call-center",
    title: "کال سنتر",
    statusText: "غیرفعال",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: "inactive",
    isActive: false,
    actionHref: "/clinic-dashboard/modules/call-center",
  },
]

export interface PackagesAndModulesProps {
  packages?: PackageItem[]
  modules?: PackageItem[]
}

export function PackagesAndModulesCard({
  packages = defaultPackagesList,
  modules = defaultModulesList,
}: PackagesAndModulesProps) {
  return (
    <Card className="border-border/85 bg-card shadow-2xs" dir="rtl">
      <CardHeader className="border-b border-border/70 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary dark:bg-primary/20">
            <Package className="size-4" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              پکیج‌ها و ماژول‌ها
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              وضعیت اشتراک، اعتبار پیامک و ماژول‌های فعال مرکز
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* ردیف پکیج‌های اصلی */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {packages.map((pkg) => {
            const Icon = iconMap[pkg.iconType] || Package
            const iconBox =
              iconBoxMap[pkg.iconType] ||
              "bg-primary/12 text-primary dark:bg-primary/20"

            return (
              <div
                key={pkg.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors duration-150",
                  pkg.colorClass
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl",
                      iconBox
                    )}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="truncate text-sm font-semibold text-foreground">
                      {pkg.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-medium tabular-nums text-muted-foreground">
                        {pkg.statusText}
                      </span>
                      {pkg.badgeText ? (
                        <Badge
                          variant="outline"
                          className="h-4 border-amber-500/30 bg-amber-500/10 px-1.5 py-0 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                        >
                          {pkg.badgeText}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href={pkg.actionHref} />}
                  className="h-8 shrink-0 gap-1 rounded-lg border-border/80 bg-background px-2.5 text-xs font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="size-3.5 text-muted-foreground" />
                  <span>ارتقا / خرید</span>
                </Button>
              </div>
            )
          })}
        </div>

        {/* زیربخش ماژول‌ها */}
        {modules.length > 0 ? (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold text-muted-foreground">
                ماژول‌های قابل‌توسعه
              </span>
              <div className="h-px flex-1 bg-border/70" />
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {modules.map((mod) => {
                const Icon = iconMap[mod.id] || Bot
                const iconBox = mod.isActive
                  ? iconBoxMap.active
                  : iconBoxMap.inactive

                return (
                  <div
                    key={mod.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors duration-150",
                      mod.colorClass
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl",
                          iconBox
                        )}
                      >
                        <Icon className="size-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="truncate text-sm font-semibold text-foreground">
                          {mod.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs">
                          <span
                            className={cn(
                              "size-1.5 shrink-0 rounded-full",
                              mod.isActive
                                ? "bg-emerald-500"
                                : "bg-muted-foreground/40"
                            )}
                          />
                          {mod.isActive ? (
                            <span className="font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                              {mod.statusText}
                            </span>
                          ) : (
                            <span className="font-medium text-muted-foreground">
                              {mod.statusText}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      nativeButton={false}
                      render={<Link href={mod.actionHref} />}
                      className="h-8 shrink-0 gap-1 rounded-lg border-border/80 bg-background px-2.5 text-xs font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Plus className="size-3.5 text-muted-foreground" />
                      <span>ارتقا / خرید</span>
                    </Button>
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
