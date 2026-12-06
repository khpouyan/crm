// app/clinic-dashboard/(dashboard)/page.tsx
import { PackagesAndModulesCard } from "@/components/clinic-dashboard/PackagesAndModulesCard";
import { ClinicStatCards } from "@/components/clinic-dashboard/ClinicStatCards";
import { ClinicAlertsCard } from "@/components/clinic-dashboard/ClinicAlertsCard";
import { ClinicTutorialsCard } from "@/components/clinic-dashboard/ClinicTutorialsCard";
import {
  getDashboardStatsAction,
  getClinicPackageDataAction,
  getClinicModulesAction,
  getLowStockAlertsAction,
} from "./queries";
import type { PackageItem } from "@/components/clinic-dashboard/PackagesAndModulesCard";
import type { StatItem } from "@/components/clinic-dashboard/ClinicStatCards";
import type { AlertItem } from "@/components/clinic-dashboard/ClinicAlertsCard";
import {
  FolderOpen,
  Activity,
  CalendarDays,
  MessageCircle,
  Package,
  MessageSquare,
  HardDrive,
  Bot,
  Percent,
  Headphones,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClinicDashboardPage() {
  // دریافت داده‌های واقعی از دیتابیس
  const [statsResult, packageResult, modulesResult, alertsResult] =
    await Promise.all([
      getDashboardStatsAction(),
      getClinicPackageDataAction(),
      getClinicModulesAction(),
      getLowStockAlertsAction(),
    ]);

  // آمار کارت‌ها
  const stats: StatItem[] = [
    {
      id: "records",
      title: "پرونده‌ها",
      icon: FolderOpen,
      cardBg:
        "bg-blue-50/70 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-900/40",
      iconBg: "bg-blue-500 text-white",
      dotColor: "bg-blue-500",
      countColor: "text-blue-600 dark:text-blue-400",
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
      icon: Activity,
      cardBg:
        "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900/40",
      iconBg: "bg-emerald-500 text-white",
      dotColor: "bg-emerald-500",
      countColor: "text-emerald-600 dark:text-emerald-400",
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
      icon: CalendarDays,
      cardBg:
        "bg-purple-50/70 dark:bg-purple-950/20 border-purple-200/60 dark:border-purple-900/40",
      iconBg: "bg-purple-500 text-white",
      dotColor: "bg-purple-500",
      countColor: "text-purple-600 dark:text-purple-400",
      rows: [
        {
          label: "امروز",
          value:
            statsResult.stats?.appointments.today.toLocaleString("fa-IR") || "۰",
        },
        {
          label: "فردا",
          value:
            statsResult.stats?.appointments.tomorrow.toLocaleString("fa-IR") ||
            "۰",
        },
      ],
    },
    {
      id: "messages",
      title: "پیام‌ها",
      icon: MessageCircle,
      cardBg:
        "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-900/40",
      iconBg: "bg-amber-500 text-white",
      dotColor: "bg-amber-500",
      countColor: "text-amber-600 dark:text-amber-400",
      rows: [
        {
          label: "دیروز",
          value:
            statsResult.stats?.messages.yesterday.toLocaleString("fa-IR") || "۰",
        },
        {
          label: "امروز",
          value:
            statsResult.stats?.messages.today.toLocaleString("fa-IR") || "۰",
        },
      ],
    },
  ];

  // پکیج‌های اصلی
  const pkgData = packageResult.data;
  const packages: PackageItem[] = [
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
      colorClass:
        pkgData && pkgData.daysRemaining > 0 && pkgData.daysRemaining <= 10
          ? "border-amber-400/70 bg-amber-50/40 dark:bg-amber-950/15"
          : "border-border/70 bg-card",
      iconBgClass: "bg-blue-600 text-white",
      icon: Package,
      isActive: pkgData ? pkgData.daysRemaining > 0 : false,
      actionHref: "/clinic-dashboard/packages/clinic",
    },
    {
      id: "sms",
      title: "پیامک",
      statusText: pkgData
        ? `${pkgData.smsBalance.toLocaleString("fa-IR")} عدد مانده`
        : "۰ عدد",
      colorClass:
        pkgData && pkgData.smsBalance <= 10
          ? "border-rose-400/70 bg-rose-50/40 dark:bg-rose-950/15"
          : "border-border/70 bg-card",
      iconBgClass: "bg-emerald-500 text-white",
      icon: MessageSquare,
      isActive: true,
      actionHref: "/clinic-dashboard/packages/sms",
    },
    {
      id: "storage",
      title: "فضای ذخیره‌سازی",
      statusText: pkgData
        ? `${(pkgData.storageMaxMB - pkgData.storageUsedMB).toLocaleString("fa-IR")} مگابایت مانده`
        : "نامحدود",
      colorClass: "border-border/70 bg-card",
      iconBgClass: "bg-blue-500 text-white",
      icon: HardDrive,
      isActive: true,
      actionHref: "/clinic-dashboard/packages/storage",
    },
  ];

  // ماژول‌ها
  const moduleIconMap: Record<string, React.ElementType> = {
    ai: Bot,
    "ai-assistant": Bot,
    commission: Percent,
    "call-center": Headphones,
    accounting: Activity,
  };

  const modules: PackageItem[] = (modulesResult.modules || []).slice(0, 3).map((mod) => ({
    id: mod.moduleKey,
    title: mod.moduleName,
    statusText: mod.isEnabled
      ? mod.daysRemaining
        ? `${mod.daysRemaining.toLocaleString("fa-IR")} روز مانده`
        : "فعال"
      : "غیرفعال",
    colorClass: "border-border/70 bg-card",
    iconBgClass: mod.isEnabled
      ? "bg-emerald-500 text-white"
      : "bg-gray-400 text-white",
    icon: moduleIconMap[mod.moduleKey] || Bot,
    isActive: mod.isEnabled,
    actionHref: `/clinic-dashboard/modules/${mod.moduleKey}`,
  }));

  // اعلان‌های موجودی کم
  const alerts: AlertItem[] = (alertsResult.alerts || []).map((alert) => ({
    id: alert.id,
    text: `موجودی ${alert.productName} کمتر از حد مجاز است (${alert.currentQuantity.toLocaleString("fa-IR")} از ${alert.minStockLevel.toLocaleString("fa-IR")}).`,
    href: "/clinic-dashboard/inventory/low-stock",
  }));

  return (
    <div className="flex flex-1 flex-col gap-6" dir="rtl">
      {/* عنوان و توضیح صفحه */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          داشبورد
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          خلاصه‌ای از وضعیت کلینیک شما
        </p>
      </div>

      {/* ردیف اول: باکس پکیج‌ها و ماژول‌ها */}
      <PackagesAndModulesCard packages={packages} modules={modules} />

      {/* ردیف دوم: ۴ کارت آماری (پرونده‌ها، سرویس‌ها، نوبت‌ها، پیام‌ها) */}
      <ClinicStatCards stats={stats} />

      {/* ردیف سوم: اعلان‌ها (۷ ستون) و آموزش‌ها (۵ ستون) در کنار هم */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7">
          <ClinicAlertsCard
            alerts={alerts.length > 0 ? alerts : undefined}
            viewAllHref="/clinic-dashboard/inventory/low-stock"
          />
        </div>
        <div className="lg:col-span-5">
          <ClinicTutorialsCard />
        </div>
      </div>
    </div>
  );
}
