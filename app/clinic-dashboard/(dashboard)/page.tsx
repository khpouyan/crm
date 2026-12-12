import Link from "next/link"
import { CalendarPlus, FolderPlus, LayoutDashboard } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ClinicAlertsCard } from "@/components/clinic-dashboard/dashboard/clinic-alerts-card"
import { ClinicStatCards } from "@/components/clinic-dashboard/dashboard/clinic-stat-cards"
import { ClinicTutorialsCard } from "@/components/clinic-dashboard/dashboard/clinic-tutorials-card"
import { PackagesAndModulesCard } from "@/components/clinic-dashboard/dashboard/packages-and-modules-card"
import {
  getClinicModulesAction,
  getClinicPackageDataAction,
  getDashboardStatsAction,
  getLowStockAlertsAction,
} from "./queries"

export const dynamic = "force-dynamic"

async function getDashboardData() {
  const [statsResult, packageResult, modulesResult, alertsResult] =
    await Promise.all([
      getDashboardStatsAction(),
      getClinicPackageDataAction(),
      getClinicModulesAction(),
      getLowStockAlertsAction(),
    ])

  if (!statsResult.success || !packageResult.success || !modulesResult.success) {
    throw new Error(
      statsResult.error ||
        packageResult.error ||
        modulesResult.error ||
        "خطا در دریافت داده‌ها"
    )
  }

  const pkgData = packageResult.data
  const modules = modulesResult.modules || []

  const stats = [
    {
      id: "records",
      title: "پرونده‌ها",
      cardBg: "border-border/85 bg-card hover:border-border",
      rowBorderClass: "border-border/80 bg-muted/20 hover:bg-muted/40",
      iconBg: "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
      dotColor: "bg-blue-500",
      countColor: "text-blue-700 dark:text-blue-300",
      rows: [
        {
          label: "دیروز",
          value: statsResult.stats?.clients.yesterday.toLocaleString("fa-IR") || "۰",
        },
        {
          label: "امروز",
          value: statsResult.stats?.clients.today.toLocaleString("fa-IR") || "۰",
        },
      ],
    },
    {
      id: "services",
      title: "سرویس‌ها",
      cardBg: "border-border/85 bg-card hover:border-border",
      rowBorderClass: "border-border/80 bg-muted/20 hover:bg-muted/40",
      iconBg: "bg-emerald-600/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
      dotColor: "bg-emerald-500",
      countColor: "text-emerald-700 dark:text-emerald-300",
      rows: [
        {
          label: "دیروز",
          value: statsResult.stats?.services.yesterday.toLocaleString("fa-IR") || "۰",
        },
        {
          label: "امروز",
          value: statsResult.stats?.services.today.toLocaleString("fa-IR") || "۰",
        },
      ],
    },
    {
      id: "appointments",
      title: "نوبت‌ها",
      cardBg: "border-border/85 bg-card hover:border-border",
      rowBorderClass: "border-border/80 bg-muted/20 hover:bg-muted/40",
      iconBg: "bg-violet-600/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400",
      dotColor: "bg-violet-500",
      countColor: "text-violet-700 dark:text-violet-300",
      rows: [
        {
          label: "امروز",
          value: statsResult.stats?.appointments.today.toLocaleString("fa-IR") || "۰",
        },
        {
          label: "فردا",
          value: statsResult.stats?.appointments.tomorrow.toLocaleString("fa-IR") || "۰",
        },
      ],
    },
    {
      id: "messages",
      title: "پیام‌ها",
      cardBg: "border-border/85 bg-card hover:border-border",
      rowBorderClass: "border-border/80 bg-muted/20 hover:bg-muted/40",
      iconBg: "bg-amber-600/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
      dotColor: "bg-amber-500",
      countColor: "text-amber-700 dark:text-amber-300",
      rows: [
        {
          label: "دیروز",
          value: statsResult.stats?.messages.yesterday.toLocaleString("fa-IR") || "۰",
        },
        {
          label: "امروز",
          value: statsResult.stats?.messages.today.toLocaleString("fa-IR") || "۰",
        },
      ],
    },
  ]

  const packages = [
    {
      id: "clinic",
      title: pkgData?.planName || "بدون پلن",
      statusText:
        pkgData && pkgData.daysRemaining > 0
          ? `${pkgData.daysRemaining.toLocaleString("fa-IR")} روز مانده`
          : "منقضی شده",
      badgeText:
        pkgData && pkgData.daysRemaining > 0 && pkgData.daysRemaining <= 10
          ? "رو به اتمام"
          : undefined,
      colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
      iconType: "clinic",
      isActive: pkgData ? pkgData.daysRemaining > 0 : false,
      actionHref: "/clinic-dashboard/packages/clinic",
    },
    {
      id: "sms",
      title: "پیامک",
      statusText: pkgData
        ? `${pkgData.smsBalance.toLocaleString("fa-IR")} عدد مانده`
        : "۰ عدد",
      colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
      iconType: "sms",
      isActive: true,
      actionHref: "/clinic-dashboard/packages/sms",
    },
    {
      id: "storage",
      title: "فضای ذخیره‌سازی",
      statusText: pkgData
        ? `${(pkgData.storageMaxMB - pkgData.storageUsedMB).toLocaleString("fa-IR")} مگابایت مانده`
        : "نامحدود",
      colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
      iconType: "storage",
      isActive: true,
      actionHref: "/clinic-dashboard/packages/storage",
    },
  ]

  const modulesData = modules.slice(0, 3).map((mod) => ({
    id: mod.moduleKey,
    title: mod.moduleName,
    statusText: mod.isEnabled
      ? mod.daysRemaining
        ? `${mod.daysRemaining.toLocaleString("fa-IR")} روز مانده`
        : "فعال"
      : "غیرفعال",
    colorClass: "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/35",
    iconType: mod.isEnabled ? "active" : "inactive",
    isActive: mod.isEnabled,
    actionHref: `/clinic-dashboard/modules/${mod.moduleKey}`,
  }))

  const alerts = (alertsResult.alerts || []).map((alert) => ({
    id: alert.id,
    text: `موجودی ${alert.productName} کمتر از حد مجاز است (${alert.currentQuantity.toLocaleString("fa-IR")} از ${alert.minStockLevel.toLocaleString("fa-IR")}).`,
    href: "/clinic-dashboard/inventory/low-stock",
  }))

  return { stats, packages, modules: modulesData, alerts }
}

export default async function ClinicDashboardPage() {
  let data
  try {
    data = await getDashboardData()
  } catch (error) {
    console.error("Dashboard error:", error)
    return (
      <div className="flex flex-1 flex-col gap-6 p-4 md:p-0" dir="rtl">
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-6 text-center text-sm font-medium text-destructive">
            خطایی در بارگذاری اطلاعات داشبورد رخ داد. لطفاً صفحه را مجدداً بارگذاری کنید.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-0" dir="rtl">
      {/* هدر صفحه و دسترسی‌های سریع */}
      <Card className="border-border/85 bg-card shadow-2xs">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground md:text-2xl">
              <LayoutDashboard className="size-6 shrink-0 text-primary" />
              <span>داشبورد</span>
            </h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              خلاصه‌ای از وضعیت اشتراک، آمار روزانه، هشدارهای انبار و آموزش‌های کلینیک
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/clinic-dashboard/clients" />}
              className="h-9 flex-1 gap-1.5 rounded-lg border-border/80 bg-muted/25 sm:flex-initial"
            >
              <FolderPlus className="size-4 text-primary" />
              <span>پرونده و مراجعین</span>
            </Button>
            <Button
              size="sm"
              nativeButton={false}
              render={<Link href="/clinic-dashboard/calendar" />}
              className="h-9 flex-1 gap-1.5 rounded-lg sm:flex-initial"
            >
              <CalendarPlus className="size-4" />
              <span>تقویم نوبت‌دهی</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ردیف اول: پکیج‌ها و ماژول‌ها */}
      <PackagesAndModulesCard packages={data.packages} modules={data.modules} />

      {/* ردیف دوم: ۴ کارت آماری */}
      <ClinicStatCards stats={data.stats} />

      {/* ردیف سوم: اعلان‌ها و آموزش‌ها */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ClinicAlertsCard
            alerts={data.alerts.length > 0 ? data.alerts : undefined}
            viewAllHref="/clinic-dashboard/inventory/low-stock"
          />
        </div>
        <div className="lg:col-span-5">
          <ClinicTutorialsCard />
        </div>
      </div>
    </div>
  )
}
