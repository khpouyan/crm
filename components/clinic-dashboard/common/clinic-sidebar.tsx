"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  ArrowRight,
  BellRing,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  ChartColumn,
  Check,
  ChevronRight,
  ChevronsUpDown,
  CreditCard,
  FileText,
  FolderArchive,
  Gift,
  Landmark,
  LifeBuoy,
  Loader2,
  Mail,
  Package,
  Percent,
  Settings2,
  SlidersHorizontal,
  Stethoscope,
  Users,
  Wallet,
  Sparkles,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { toastManager } from "@/components/ui/toast"
import { LogoutButton } from "@/components/clinic-dashboard/common/logout-button"
import { switchActiveClinicAction } from "@/app/clinic-dashboard/(auth)/login/clinic-auth"
import { PermissionKey } from "@/lib/permissions"
import { cn } from "@/lib/core/utils"

export interface SidebarUserProp {
  name: string
  phone: string
  avatar?: string
  jobTitle: string
  isOwner: boolean
  permissions: string[]
}

export interface SidebarClinicOption {
  clinicUserId: string
  clinicId: string
  clinicName: string
  isOwner: boolean
  jobTitle: string
}

export interface SidebarClinicProp {
  name: string
  planName?: string
  daysRemaining?: number
  enabledModules?: string[]
  activeClinicUserId?: string
  availableClinics?: SidebarClinicOption[]
  pendingBookingRequestsCount?: number
  cancelRescheduleRequestsCount?: number
}

interface NavSingleItem {
  name: string
  icon: React.ElementType
  href: string
  requiredAnyPermissions?: PermissionKey[]
  requiredModule?: string
  badgeKey?: "pendingBookingRequests" | "cancelRescheduleRequests"
}

interface NavLeafItem {
  title: string
  href: string
  requiredAnyPermissions?: PermissionKey[]
  requiredModule?: string
}

interface NavSubItem {
  title: string
  href?: string
  requiredAnyPermissions?: PermissionKey[]
  requiredModule?: string
  items?: NavLeafItem[]
}

interface NavGroupItem {
  title: string
  icon: React.ElementType
  defaultOpen?: boolean
  requiredAnyPermissions?: PermissionKey[]
  requiredModule?: string
  items: NavSubItem[]
}

const ACTIVE_ITEM_CLASS =
  "relative bg-primary/25 text-primary font-semibold hover:bg-primary/30 before:content-[''] before:absolute before:inset-y-1.5 before:start-0 before:w-1 before:rounded-full before:bg-primary dark:bg-primary/25 dark:text-foreground dark:hover:bg-primary/30"

const INACTIVE_ITEM_CLASS =
  "relative bg-transparent text-sidebar-foreground/85 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground dark:text-sidebar-foreground/85 dark:hover:text-sidebar-foreground"

function getCurrentFullPathWithQuery(
  pathname: string,
  searchParams: URLSearchParams | null
): string {
  const query = searchParams?.toString()
  return query ? `${pathname}?${query}` : pathname
}

function isNavHrefActive(
  targetHref: string,
  pathname: string,
  fullPath: string,
  allKnownHrefs?: string[]
): boolean {
  if (!targetHref || targetHref === "#") return false

  if (targetHref.includes("?")) {
    return fullPath === targetHref
  }

  if (
    pathname === "/clinic-dashboard/settings/panel" &&
    fullPath.includes("?tab=files")
  ) {
    return false
  }

  if (targetHref === "/clinic-dashboard") {
    return pathname === targetHref
  }

  if (pathname === targetHref) {
    return true
  }

  if (!pathname.startsWith(`${targetHref}/`)) {
    return false
  }

  if (allKnownHrefs && allKnownHrefs.length > 0) {
    const hasMoreSpecificMatch = allKnownHrefs.some(
      (href) =>
        href !== targetHref &&
        !href.includes("?") &&
        href.startsWith(`${targetHref}/`) &&
        (pathname === href || pathname.startsWith(`${href}/`))
    )
    if (hasMoreSpecificMatch) {
      return false
    }
  }

  return true
}

function collectGroupHrefs(group: NavGroupItem): string[] {
  const hrefs: string[] = []
  for (const sub of group.items) {
    if (sub.href) {
      hrefs.push(sub.href)
    }
    if (sub.items) {
      for (const leaf of sub.items) {
        hrefs.push(leaf.href)
      }
    }
  }
  return hrefs
}

const SINGLE_TOP_ITEMS: NavSingleItem[] = [
  {
    name: "داشبورد",
    icon: ChartColumn,
    href: "/clinic-dashboard",
  },
  {
    name: "پرونده و مراجعین",
    icon: FolderArchive,
    href: "/clinic-dashboard/clients",
    requiredAnyPermissions: [
      "patients.view",
      "patients.create",
      "patients.edit",
      "patients.visit_report",
    ],
  },
  {
    name: "تقویم نوبت دهی",
    icon: CalendarDays,
    href: "/clinic-dashboard/calendar",
    requiredAnyPermissions: [
      "appointments.view",
      "appointments.create",
      "appointments.edit",
    ],
  },
  {
    name: "در انتظار نوبت‌دهی",
    icon: CalendarClock,
    href: "/clinic-dashboard/booking-requests",
    badgeKey: "pendingBookingRequests",
    requiredAnyPermissions: [
      "appointments.view",
      "appointments.create",
      "appointments.edit",
    ],
  },
  {
    name: "درخواست لغو و جابه‌جایی",
    icon: CalendarX2,
    href: "/clinic-dashboard/cancel-reschedule-requests",
    badgeKey: "cancelRescheduleRequests",
    requiredAnyPermissions: [
      "appointments.view",
      "appointments.create",
      "appointments.edit",
    ],
  },
]

const COLLAPSIBLE_GROUPS: NavGroupItem[] = [
  {
    title: "صندوق و حسابداری",
    icon: Wallet,
    requiredAnyPermissions: [
      "finance.accounting",
      "finance.visit_report",
      "patients.visit_report",
    ],
    items: [
      {
        title: "خدمات",
        href: "/clinic-dashboard/accounting/services",
        requiredAnyPermissions: ["finance.accounting", "finance.visit_report"],
      },
      {
        title: "دریافتی",
        href: "/clinic-dashboard/accounting/receivables",
        requiredAnyPermissions: ["finance.accounting"],
      },
      {
        title: "مطالبات",
        href: "/clinic-dashboard/accounting/claims",
        requiredAnyPermissions: ["finance.accounting"],
      },
      {
        title: "کیف پول",
        href: "/clinic-dashboard/accounting/wallet",
        requiredAnyPermissions: ["finance.accounting"],
      },
      {
        title: "پرداختی‌ها",
        href: "/clinic-dashboard/accounting/payouts",
        requiredAnyPermissions: ["finance.accounting"],
      },
      {
        title: "بدهی‌ها",
        href: "/clinic-dashboard/accounting/debts",
        requiredAnyPermissions: ["finance.accounting"],
      },
      {
        title: "تنظیمات حسابداری",
        href: "/clinic-dashboard/accounting/settings",
        requiredAnyPermissions: ["finance.accounting", "management.settings"],
      },
    ],
  },
  {
    title: "کمیسیون و پرکیس",
    icon: Percent,
    requiredAnyPermissions: ["finance.commission"],
    requiredModule: "commission",
    items: [
      {
        title: "قوانین سهم",
        href: "/clinic-dashboard/percase-commission",
        requiredAnyPermissions: ["finance.commission"],
      },
      {
        title: "تراکنش‌ها",
        href: "/clinic-dashboard/percase-commission/transactions",
        requiredAnyPermissions: ["finance.commission"],
      },
    ],
  },
  {
    title: "انبار کالا",
    icon: Package,
    requiredAnyPermissions: ["finance.inventory", "tools.inventory_view"],
    items: [
      {
        title: "تعریف کالا و مصرفی",
        href: "/clinic-dashboard/inventory/products",
        requiredAnyPermissions: ["finance.inventory", "tools.inventory_view"],
      },
      {
        title: "ورود کالا به انبار",
        href: "/clinic-dashboard/inventory/stock-in",
        requiredAnyPermissions: ["finance.inventory"],
      },
      {
        title: "خروج کالا از انبار",
        href: "/clinic-dashboard/inventory/stock-out",
        requiredAnyPermissions: ["finance.inventory"],
      },
      {
        title: "کالاهای تمام‌شده و رو به اتمام",
        href: "/clinic-dashboard/inventory/low-stock",
        requiredAnyPermissions: ["finance.inventory", "tools.inventory_view"],
      },
      {
        title: "کالاهای وارد شده با تامین کننده ها",
        href: "/clinic-dashboard/inventory/suppliers",
        requiredAnyPermissions: ["finance.inventory"],
      },
      {
        title: "کالاهای کسر شده با خدمات",
        href: "/clinic-dashboard/inventory/service-usage",
        requiredAnyPermissions: ["finance.inventory", "tools.inventory_view"],
      },
      {
        title: "گزارش فروش و مصرف کالاها",
        href: "/clinic-dashboard/inventory/sales-report",
        requiredAnyPermissions: ["finance.inventory", "finance.accounting"],
      },
    ],
  },
  {
    title: "وب‌پوش",
    icon: BellRing,
    defaultOpen: false,
    items: [
      {
        title: "پیام‌های سیستمی",
        href: "/clinic-dashboard/web-push/system-messages",
      },
      {
        title: "پیام‌های مراقبتی",
        href: "/clinic-dashboard/web-push/care-messages",
      },
      {
        title: "پیام‌های انبوه",
        href: "/clinic-dashboard/web-push/bulk-messages",
      },
      {
        title: "گزارشات",
        href: "/clinic-dashboard/web-push/reports",
      },
    ],
  },
  {
    title: "پیامک‌ها",
    icon: Mail,
    defaultOpen: false,
    items: [
      {
        title: "پیام‌های سیستمی",
        href: "/clinic-dashboard/sms/system-messages",
      },
      {
        title: "پیام‌های مراقبتی",
        href: "/clinic-dashboard/sms/care-messages",
      },
      {
        title: "پیام‌های انبوه",
        href: "/clinic-dashboard/sms/bulk-messages",
      },
      {
        title: "گزارشات",
        href: "/clinic-dashboard/sms/reports",
      },
    ],
  },
]

const SECONDARY_ITEMS: NavSingleItem[] = [
  {
    name: "تخفیف‌ها و جایزه‌ها",
    icon: Gift,
    href: "/clinic-dashboard/discounts",
    requiredAnyPermissions: ["other.discounts"],
  },
  {
    name: "پرسنل",
    icon: Users,
    href: "/clinic-dashboard/staffs",
    requiredAnyPermissions: ["management.settings"],
  },
  {
    name: "کیف پول و مصرف کلینیک",
    icon: CreditCard,
    href: "/clinic-dashboard/wallet",
    requiredAnyPermissions: ["management.settings", "finance.accounting"],
  },
  {
    name: "پشتیبانی و تیکت",
    icon: LifeBuoy,
    href: "/clinic-dashboard/tickets",
    requiredAnyPermissions: ["other.messages"],
  },
]

const SETTINGS_TOP_ITEMS: NavSingleItem[] = [
  {
    name: "تنظیمات ظاهری",
    icon: SlidersHorizontal,
    href: "/clinic-dashboard/settings/panel",
  },
  {
    name: "تنظیمات پرونده‌ها",
    icon: FileText,
    href: "/clinic-dashboard/settings/panel?tab=files",
    requiredAnyPermissions: ["management.settings"],
  },
  {
    name: "تعریف سرویس و خدمات",
    icon: Stethoscope,
    href: "/clinic-dashboard/services",
    requiredAnyPermissions: [
      "services.view",
      "services.create",
      "services.edit",
    ],
  },
  {
    name: "پرسنل",
    icon: Users,
    href: "/clinic-dashboard/staffs",
    requiredAnyPermissions: ["management.settings"],
  },
]

const SETTINGS_APPOINTMENT_GROUPS: NavGroupItem[] = [
  {
    title: "تنظیمات نوبت دهی",
    icon: CalendarDays,
    defaultOpen: true,
    requiredAnyPermissions: [
      "appointments.settings",
      "management.settings",
      "appointments.self_schedule",
      "appointments.view",
    ],
    items: [
      {
        title: "ساعات کاری کلینیک",
        href: "/clinic-dashboard/settings/appointments/working-hours",
        requiredAnyPermissions: ["appointments.settings"],
      },
      {
        title: "مدیریت فضاها",
        href: "/clinic-dashboard/settings/appointments/spaces",
        requiredAnyPermissions: [
          "appointments.settings",
          "management.settings",
        ],
      },
      {
        title: "زمان‌بندی پرسنل",
        href: "/clinic-dashboard/settings/appointments/staff-schedule",
        requiredAnyPermissions: [
          "appointments.settings",
          "management.settings",
          "appointments.self_schedule",
        ],
      },
      {
        title: "نمای کلی حضور پرسنل",
        href: "/clinic-dashboard/settings/appointments/overview",
        requiredAnyPermissions: [
          "appointments.settings",
          "management.settings",
          "appointments.view",
        ],
      },
      {
        title: "نوبت‌دهی آنلاین",
        href: "/clinic-dashboard/settings/appointments/online-booking",
        requiredAnyPermissions: [
          "appointments.settings",
          "management.settings",
        ],
      },
    ],
  },
]

const SETTINGS_EXTRA_ITEMS: NavSingleItem[] = [
  {
    name: "مشخصات و اطلاعات مرکز",
    icon: Building2,
    href: "/clinic-dashboard/settings/clinic-profile",
    requiredAnyPermissions: ["management.settings"],
  },
  {
    name: "تنظیمات مالی و اعتباری",
    icon: Landmark,
    href: "/clinic-dashboard/settings/financial",
    requiredAnyPermissions: ["management.settings", "finance.accounting"],
  },
  {
    name: "کیف پول و مصرف کلینیک",
    icon: CreditCard,
    href: "/clinic-dashboard/wallet",
    requiredAnyPermissions: ["management.settings", "finance.accounting"],
  },
  {
    name: "تنظیمات دستیار هوشمند",
    icon: Sparkles,
    href: "/clinic-dashboard/settings/ai-assistant",
    requiredAnyPermissions: ["management.settings"],
  },
]

const BACK_TO_DASHBOARD_ITEMS: NavSingleItem[] = [
  {
    name: "بازگشت به داشبورد",
    icon: ArrowRight,
    href: "/clinic-dashboard",
  },
]

const ALL_KNOWN_NAV_HREFS: string[] = [
  ...SINGLE_TOP_ITEMS.map((i) => i.href),
  ...COLLAPSIBLE_GROUPS.flatMap((g) => collectGroupHrefs(g)),
  ...SECONDARY_ITEMS.map((i) => i.href),
  ...SETTINGS_TOP_ITEMS.map((i) => i.href),
  ...SETTINGS_APPOINTMENT_GROUPS.flatMap((g) => collectGroupHrefs(g)),
  ...SETTINGS_EXTRA_ITEMS.map((i) => i.href),
  ...BACK_TO_DASHBOARD_ITEMS.map((i) => i.href),
]

function hasAccessToItem(
  user: SidebarUserProp,
  enabledModules: string[] | undefined,
  requiredAnyPermissions?: PermissionKey[],
  requiredModule?: string
): boolean {
  if (requiredModule && Array.isArray(enabledModules)) {
    if (!enabledModules.includes(requiredModule)) {
      return false
    }
  }

  if (user.isOwner) {
    return true
  }

  if (!requiredAnyPermissions || requiredAnyPermissions.length === 0) {
    return true
  }

  return requiredAnyPermissions.some((perm) => user.permissions.includes(perm))
}

function ClinicBrandHeader({
  clinic,
  isSettingsMode,
}: {
  clinic: SidebarClinicProp
  isSettingsMode?: boolean
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const [switchingClinicUserId, setSwitchingClinicUserId] = React.useState<
    string | null
  >(null)
  const availableClinics = clinic.availableClinics || []
  const canSwitch = availableClinics.length > 1
  const isSwitching = Boolean(switchingClinicUserId)

  const handleSwitchClinic = async (target: SidebarClinicOption) => {
    if (isSwitching || target.clinicUserId === clinic.activeClinicUserId) return
    setSwitchingClinicUserId(target.clinicUserId)
    try {
      const res = await switchActiveClinicAction(target.clinicUserId)
      if (res.success) {
        if (isMobile) setOpenMobile(false)
        toastManager.add({
          type: "success",
          title: "کلینیک فعال تغییر کرد",
          description: `در حال ورود به ${target.clinicName}...`,
        })
        window.location.assign("/clinic-dashboard")
      } else {
        toastManager.add({
          type: "error",
          title: "خطا در تغییر کلینیک",
          description: res.error || "مجوز دسترسی به این کلینیک را ندارید.",
        })
        setSwitchingClinicUserId(null)
      }
    } catch {
      toastManager.add({
        type: "error",
        title: "خطای ارتباط با سرور",
        description: "لطفاً دوباره تلاش کنید.",
      })
      setSwitchingClinicUserId(null)
    }
  }

  const headerContent = (
    <div className="flex w-full items-center gap-2.5 rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-2 transition-colors hover:bg-sidebar-accent/70">
      <div className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
        {isSwitching ? (
          <Loader2 className="size-4 animate-spin" />
        ) : isSettingsMode ? (
          <Settings2 className="size-4" />
        ) : (
          <Building2 className="size-4" />
        )}
      </div>
      <div className="grid min-w-0 flex-1 text-start leading-tight">
        <span className="truncate text-sm font-bold text-sidebar-foreground">
          {isSettingsMode ? "تنظیمات کلینیک" : clinic.name}
        </span>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="truncate text-[11px] text-muted-foreground">
            {isSwitching
              ? "در حال تعویض شعبه..."
              : isSettingsMode
                ? clinic.name
                : clinic.planName || "پنل کلینیک"}
          </span>
          {!isSettingsMode &&
          typeof clinic.daysRemaining === "number" &&
          clinic.daysRemaining > 0 ? (
            <Badge
              variant="secondary"
              className="h-4 px-1.5 text-[10px] font-normal tabular-nums"
            >
              {clinic.daysRemaining.toLocaleString("fa-IR")} روز
            </Badge>
          ) : null}
        </div>
      </div>
      {canSwitch ? (
        isSwitching ? (
          <Loader2 className="ms-auto size-4 shrink-0 animate-spin text-primary" />
        ) : (
          <ChevronsUpDown className="ms-auto size-4 shrink-0 text-muted-foreground" />
        )
      ) : null}
    </div>
  )

  if (!canSwitch) {
    return (
      <SidebarMenu>
        <SidebarMenuItem className="p-1">{headerContent}</SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem className="p-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            className="w-full text-start outline-none"
            disabled={isSwitching}
          >
            {headerContent}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-60 rounded-xl"
            side={isMobile ? "bottom" : "left"}
            align="start"
            sideOffset={6}
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">
              انتخاب شعبه / کلینیک فعال
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {availableClinics.map((item) => {
                const isCurrent = item.clinicUserId === clinic.activeClinicUserId
                const isItemSwitching = switchingClinicUserId === item.clinicUserId
                return (
                  <DropdownMenuItem
                    key={item.clinicUserId}
                    disabled={isSwitching}
                    onClick={() => handleSwitchClinic(item)}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="grid min-w-0 flex-1 text-start leading-tight">
                      <span className="truncate text-xs font-semibold">
                        {item.clinicName}
                      </span>
                      <span className="truncate text-[10px] text-muted-foreground">
                        {item.isOwner ? "مدیر کلینیک" : item.jobTitle}
                      </span>
                    </div>
                    {isItemSwitching ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                    ) : isCurrent ? (
                      <Check className="size-4 shrink-0 text-primary" />
                    ) : null}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function NavSingleList({
  items,
  label,
  user,
  enabledModules,
  pendingBookingRequestsCount = 0,
  cancelRescheduleRequestsCount = 0,
}: {
  items: NavSingleItem[]
  label?: string
  user: SidebarUserProp
  enabledModules?: string[]
  pendingBookingRequestsCount?: number
  cancelRescheduleRequestsCount?: number
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const fullPath = getCurrentFullPathWithQuery(pathname, searchParams)
  const { isMobile, setOpenMobile } = useSidebar()

  const visibleItems = items.filter((item) =>
    hasAccessToItem(
      user,
      enabledModules,
      item.requiredAnyPermissions,
      item.requiredModule
    )
  )

  if (visibleItems.length === 0) return null

  return (
    <SidebarGroup className="py-1">
      {label ? (
        <SidebarGroupLabel className="px-3 text-[11px] font-semibold text-muted-foreground">
          {label}
        </SidebarGroupLabel>
      ) : null}
      <SidebarMenu className="gap-1">
        {visibleItems.map((item) => {
          const isActive = isNavHrefActive(
            item.href,
            pathname,
            fullPath,
            ALL_KNOWN_NAV_HREFS
          )
          const badgeCount =
            item.badgeKey === "pendingBookingRequests"
              ? pendingBookingRequestsCount
              : item.badgeKey === "cancelRescheduleRequests"
                ? cancelRescheduleRequestsCount
                : 0

          return (
            <SidebarMenuItem className="px-2" key={item.name}>
              <SidebarMenuButton
                tooltip={item.name}
                isActive={isActive}
                className={cn(
                  "h-9 rounded-lg px-2.5 transition-colors duration-150",
                  isActive ? ACTIVE_ITEM_CLASS : INACTIVE_ITEM_CLASS
                )}
                render={
                  <Link
                    href={item.href}
                    onClick={() => {
                      if (isMobile) setOpenMobile(false)
                    }}
                  />
                }
              >
                <item.icon className="size-4 shrink-0" />
                <span className="truncate font-medium">{item.name}</span>
                {badgeCount > 0 && (
                  <Badge
                    variant="destructive"
                    className="ms-auto h-5 min-w-5 justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums"
                  >
                    {badgeCount > 99 ? "+۹۹" : badgeCount.toLocaleString("fa-IR")}
                  </Badge>
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavCollapsibleGroupRow({
  group,
  pathname,
  fullPath,
  isMobile,
  setOpenMobile,
}: {
  group: NavGroupItem & { items: NavSubItem[] }
  pathname: string
  fullPath: string
  isMobile: boolean
  setOpenMobile: (open: boolean) => void
}) {
  const allGroupHrefs = React.useMemo(() => collectGroupHrefs(group), [group])

  const hasActiveChild = React.useMemo(
    () =>
      allGroupHrefs.some((href) =>
        isNavHrefActive(href, pathname, fullPath, ALL_KNOWN_NAV_HREFS)
      ),
    [allGroupHrefs, pathname, fullPath]
  )

  const [isOpen, setIsOpen] = React.useState<boolean>(
    () => hasActiveChild || Boolean(group.defaultOpen)
  )

  React.useEffect(() => {
    if (hasActiveChild) {
      setIsOpen(true)
    } else if (!group.defaultOpen) {
      setIsOpen(false)
    }
  }, [hasActiveChild, group.defaultOpen])

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem className="px-2">
        <CollapsibleTrigger
          render={
            <SidebarMenuButton
              tooltip={group.title}
              isActive={false}
              className={cn(
                "h-9 rounded-lg px-2.5 transition-colors duration-150",
                hasActiveChild
                  ? "bg-transparent font-semibold text-primary dark:text-primary-foreground"
                  : INACTIVE_ITEM_CLASS
              )}
            />
          }
        >
          <group.icon className="size-4 shrink-0" />
          <span className="truncate font-medium">{group.title}</span>
          <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[open]/collapsible:rotate-90 rtl:-scale-x-100 rtl:group-data-[open]/collapsible:-rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub className="me-3.5 ms-0 mt-1 space-y-1 border-e border-sidebar-border border-s-0 pe-2.5 ps-0">
            {group.items.map((sub) => {
              if (sub.items && sub.items.length > 0) {
                return (
                  <SidebarMenuSubItem key={sub.title}>
                    <div className="py-1.5 text-[11px] font-semibold text-muted-foreground">
                      {sub.title}
                    </div>
                    <div className="space-y-1 pe-2">
                      {sub.items.map((leaf) => {
                        const isLeafActive = isNavHrefActive(
                          leaf.href,
                          pathname,
                          fullPath,
                          ALL_KNOWN_NAV_HREFS
                        )
                        return (
                          <SidebarMenuSubButton
                            key={leaf.title}
                            isActive={isLeafActive}
                            data-active={isLeafActive ? "" : undefined}
                            className={cn(
                              "h-8 rounded-md px-2.5 text-xs transition-colors duration-150",
                              isLeafActive
                                ? ACTIVE_ITEM_CLASS
                                : INACTIVE_ITEM_CLASS
                            )}
                            render={
                              <Link
                                href={leaf.href}
                                onClick={() => {
                                  if (isMobile) setOpenMobile(false)
                                }}
                              >
                                {leaf.title}
                              </Link>
                            }
                          />
                        )
                      })}
                    </div>
                  </SidebarMenuSubItem>
                )
              }

              const isSubActive = isNavHrefActive(
                sub.href || "#",
                pathname,
                fullPath,
                ALL_KNOWN_NAV_HREFS
              )

              return (
                <SidebarMenuSubItem key={sub.title}>
                  <SidebarMenuSubButton
                    isActive={isSubActive}
                    data-active={isSubActive ? "" : undefined}
                    className={cn(
                      "h-8 rounded-md px-2.5 text-xs transition-colors duration-150",
                      isSubActive ? ACTIVE_ITEM_CLASS : INACTIVE_ITEM_CLASS
                    )}
                    render={
                      <Link
                        href={sub.href || "#"}
                        onClick={() => {
                          if (isMobile) setOpenMobile(false)
                        }}
                      >
                        {sub.title}
                      </Link>
                    }
                  />
                </SidebarMenuSubItem>
              )
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function NavCollapsibleGroups({
  groups,
  label = "مدیریت و عملیات",
  user,
  enabledModules,
}: {
  groups: NavGroupItem[]
  label?: string
  user: SidebarUserProp
  enabledModules?: string[]
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const fullPath = getCurrentFullPathWithQuery(pathname, searchParams)
  const { isMobile, setOpenMobile } = useSidebar()

  const visibleGroups = groups
    .filter((group) =>
      hasAccessToItem(
        user,
        enabledModules,
        group.requiredAnyPermissions,
        group.requiredModule
      )
    )
    .map((group) => {
      const filteredItems = group.items
        .filter((sub) =>
          hasAccessToItem(
            user,
            enabledModules,
            sub.requiredAnyPermissions,
            sub.requiredModule
          )
        )
        .map((sub) => {
          if (sub.items) {
            const filteredLeafs = sub.items.filter((leaf) =>
              hasAccessToItem(
                user,
                enabledModules,
                leaf.requiredAnyPermissions,
                leaf.requiredModule
              )
            )
            return { ...sub, items: filteredLeafs }
          }
          return sub
        })
        .filter((sub) => (sub.items ? sub.items.length > 0 : Boolean(sub.href)))

      return { ...group, items: filteredItems }
    })
    .filter((group) => group.items.length > 0)

  if (visibleGroups.length === 0) return null

  return (
    <SidebarGroup className="py-1">
      {label ? (
        <SidebarGroupLabel className="px-3 text-[11px] font-semibold text-muted-foreground">
          {label}
        </SidebarGroupLabel>
      ) : null}
      <SidebarMenu className="gap-1">
        {visibleGroups.map((group) => (
          <NavCollapsibleGroupRow
            key={group.title}
            group={group}
            pathname={pathname}
            fullPath={fullPath}
            isMobile={isMobile}
            setOpenMobile={setOpenMobile}
          />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavFooterUser({ user }: { user: SidebarUserProp }) {
  const { isMobile, setOpenMobile } = useSidebar()

  const closeMobileIfNeeded = () => {
    if (isMobile) setOpenMobile(false)
  }

  const canViewWallet =
    user.isOwner ||
    user.permissions.includes("management.settings") ||
    user.permissions.includes("finance.accounting")

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="rounded-xl border border-sidebar-border bg-sidebar-accent/40 transition-colors hover:bg-sidebar-accent/70 data-[popup-open]:bg-sidebar-accent"
              />
            }
          >
            <Avatar className="size-8 rounded-lg">
              {user.avatar ? (
                <AvatarImage src={user.avatar} alt={user.name} />
              ) : null}
              <AvatarFallback className="rounded-lg bg-primary/15 font-semibold text-primary dark:text-foreground">
                {user.name.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div className="grid min-w-0 flex-1 text-start text-sm leading-tight">
              <span className="truncate font-semibold text-sidebar-foreground">
                {user.name}
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {user.jobTitle}
              </span>
            </div>
            <ChevronsUpDown className="ms-auto size-4 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "left"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              {canViewWallet && (
                <DropdownMenuItem
                  render={
                    <Link
                      href="/clinic-dashboard/wallet"
                      onClick={closeMobileIfNeeded}
                    />
                  }
                >
                  <Wallet className="size-4" />
                  کیف پول و مصرف کلینیک
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                render={
                  <Link
                    href="/clinic-dashboard/settings/panel"
                    onClick={closeMobileIfNeeded}
                  />
                }
              >
                <Settings2 className="size-4" />
                تنظیمات
              </DropdownMenuItem>
              <DropdownMenuItem
                render={
                  <Link
                    href="/clinic-dashboard/settings/panel"
                    onClick={closeMobileIfNeeded}
                  />
                }
              >
                <CreditCard className="size-4" />
                وضعیت اشتراک
              </DropdownMenuItem>
              <DropdownMenuItem
                render={
                  <Link
                    href="/clinic-dashboard/settings/clinic-profile"
                    onClick={closeMobileIfNeeded}
                  />
                }
              >
                <Settings2 className="size-4" />
                اطلاعات مرکز
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <LogoutButton />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export function ClinicSidebar({
  clinic,
  user,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  clinic: SidebarClinicProp
  user: SidebarUserProp
}) {
  const pathname = usePathname()
  const isSettingsMode =
    pathname.startsWith("/clinic-dashboard/settings") ||
    pathname === "/clinic-dashboard/services" ||
    pathname.startsWith("/clinic-dashboard/services/") ||
    pathname === "/clinic-dashboard/staffs" ||
    pathname.startsWith("/clinic-dashboard/staffs/")

  return (
    <Sidebar side="right" dir="rtl" collapsible="icon" {...props}>
      <SidebarHeader className="border-b border-sidebar-border pb-2">
        <ClinicBrandHeader clinic={clinic} isSettingsMode={isSettingsMode} />
      </SidebarHeader>
      <SidebarContent className="no-scrollbar space-y-1 py-2">
        {isSettingsMode ? (
          <>
            <NavSingleList
              items={SETTINGS_TOP_ITEMS}
              label="تنظیمات کلینیک"
              user={user}
              enabledModules={clinic.enabledModules}
            />
            <NavCollapsibleGroups
              groups={SETTINGS_APPOINTMENT_GROUPS}
              label=""
              user={user}
              enabledModules={clinic.enabledModules}
            />
            <NavSingleList
              items={SETTINGS_EXTRA_ITEMS}
              user={user}
              enabledModules={clinic.enabledModules}
            />
            <NavSingleList
              items={BACK_TO_DASHBOARD_ITEMS}
              user={user}
              enabledModules={clinic.enabledModules}
            />
          </>
        ) : (
          <>
            <NavSingleList
              items={SINGLE_TOP_ITEMS}
              label="دسترسی سریع"
              user={user}
              enabledModules={clinic.enabledModules}
              pendingBookingRequestsCount={clinic.pendingBookingRequestsCount}
              cancelRescheduleRequestsCount={clinic.cancelRescheduleRequestsCount}
            />
            <NavCollapsibleGroups
              groups={COLLAPSIBLE_GROUPS}
              user={user}
              enabledModules={clinic.enabledModules}
            />
            <NavSingleList
              items={SECONDARY_ITEMS}
              label="تیم و پشتیبانی"
              user={user}
              enabledModules={clinic.enabledModules}
            />
          </>
        )}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border pt-2">
        <NavFooterUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
