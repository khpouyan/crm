"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ChartColumn,
  ChevronRight,
  ChevronsUpDown,
  CreditCard,
  FolderArchive,
  LifeBuoy,
  Mail,
  MessageCircleCheck,
  Package,
  Settings2,
  Toolbox,
  User,
  Users,
  Wallet,
  Percent,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
import { LogoutButton } from "@/components/clinic-dashboard/common/logout-button"
import { PermissionKey } from "@/lib/permissions"

export interface SidebarUserProp {
  name: string
  phone: string
  avatar?: string
  jobTitle: string
  isOwner: boolean
  permissions: string[]
}

export interface SidebarClinicProp {
  name: string
  planName?: string
  daysRemaining?: number
  enabledModules?: string[]
}

interface NavSingleItem {
  name: string
  icon: React.ElementType
  href: string
  requiredAnyPermissions?: PermissionKey[]
  requiredModule?: string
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
  requiredAnyPermissions?: PermissionKey[]
  requiredModule?: string
  items: NavSubItem[]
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
]

const COLLAPSIBLE_GROUPS: NavGroupItem[] = [
  {
    title: "تقویم نوبت دهی",
    icon: MessageCircleCheck,
    requiredAnyPermissions: [
      "appointments.view",
      "appointments.create",
      "appointments.edit",
    ],
    items: [
      {
        title: "روزانه",
        href: "/clinic-dashboard/calendar",
        requiredAnyPermissions: ["appointments.view"],
      },
      {
        title: "ماهانه",
        href: "/clinic-dashboard/calendar?view=month",
        requiredAnyPermissions: ["appointments.view"],
      },
      {
        title: "جدولی",
        href: "/clinic-dashboard/calendar?view=table",
        requiredAnyPermissions: ["appointments.view"],
      },
      {
        title: "افزودن نوبت جدید",
        href: "/clinic-dashboard/calendar?action=new",
        requiredAnyPermissions: ["appointments.create"],
      },
      {
        title: "نوبت های در انتظار تایید",
        href: "/clinic-dashboard/calendar?status=pending",
        requiredAnyPermissions: ["appointments.view", "appointments.edit"],
      },
      {
        title: "گزارش",
        href: "/clinic-dashboard/calendar/reports",
        requiredAnyPermissions: [
          "patients.visit_report",
          "finance.visit_report",
        ],
      },
    ],
  },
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
    title: "پیامک‌ها",
    icon: Mail,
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
  {
    title: "تنظیمات",
    icon: Settings2,
    requiredAnyPermissions: [
      "management.settings",
      "finance.accounting",
      "appointments.settings",
      "appointments.self_schedule",
    ],
    items: [
      {
        title: "تنظیمات پنل",
        href: "/clinic-dashboard/settings/panel",
        requiredAnyPermissions: ["management.settings"],
      },
      {
        title: "مشخصات و اطلاعات مرکز",
        href: "/clinic-dashboard/settings/clinic-profile",
        requiredAnyPermissions: ["management.settings"],
      },
      {
        title: "تنظیمات مالی و اعتباری",
        href: "/clinic-dashboard/settings/financial",
        requiredAnyPermissions: ["management.settings", "finance.accounting"],
      },
      {
        title: "تنظیمات نوبت دهی",
        items: [
          {
            title: "ساعت کاری",
            href: "/clinic-dashboard/settings/appointments/working-hours",
            requiredAnyPermissions: ["appointments.settings"],
          },
          {
            title: "مکان‌ها",
            href: "/clinic-dashboard/settings/appointments/spaces",
            requiredAnyPermissions: ["appointments.settings", "management.settings"],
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
        ],
      },
    ],
  },
]

const SECONDARY_ITEMS: NavSingleItem[] = [
  {
    name: "پرسنل",
    icon: Users,
    href: "/clinic-dashboard/staffs",
    requiredAnyPermissions: ["management.settings"],
  },
  {
    name: "ابزارها",
    icon: Toolbox,
    href: "/clinic-dashboard/tools",
    requiredAnyPermissions: ["tools.inventory_view"],
  },
  {
    name: "پشتیبانی و تیکت",
    icon: LifeBuoy,
    href: "/clinic-dashboard/tickets",
    requiredAnyPermissions: ["other.messages"],
  },
]

function hasAccessToItem(
  user: SidebarUserProp,
  enabledModules: string[] | undefined,
  requiredAnyPermissions?: PermissionKey[],
  requiredModule?: string
): boolean {
  if (requiredModule && Array.isArray(enabledModules)) {
    if (!enabledModules.includes(requiredModule)) {
      return false;
    }
  }

  if (user.isOwner) {
    return true;
  }

  if (!requiredAnyPermissions || requiredAnyPermissions.length === 0) {
    return true;
  }

  return requiredAnyPermissions.some((perm) => user.permissions.includes(perm));
}

function ClinicBrandHeader({ clinic }: { clinic: SidebarClinicProp }) {
  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex items-center gap-2.5 p-1.5">
        <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <User className="size-4" />
        </div>
        <div className="grid flex-1 text-start text-sm leading-tight">
          <span className="truncate font-semibold">{clinic.name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {clinic.planName || "پنل کلینیک"}
          </span>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function NavSingleList({
  items,
  user,
  enabledModules,
}: {
  items: NavSingleItem[]
  user: SidebarUserProp
  enabledModules?: string[]
}) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  const visibleItems = items.filter((item) =>
    hasAccessToItem(
      user,
      enabledModules,
      item.requiredAnyPermissions,
      item.requiredModule
    )
  )

  return (
    <SidebarMenu>
      {visibleItems.map((item) => {
        const isActive =
          item.href === "/clinic-dashboard"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`)

        return (
          <SidebarMenuItem className="px-3" key={item.name}>
            <SidebarMenuButton
              tooltip={item.name}
              isActive={isActive}
              className="data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
              render={
                <Link
                  href={item.href}
                  onClick={() => {
                    if (isMobile) setOpenMobile(false)
                  }}
                />
              }
            >
              <item.icon className="size-4" />
              <span className="font-medium">{item.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}

function NavCollapsibleGroupRow({
  group,
  pathname,
  isMobile,
  setOpenMobile,
}: {
  group: NavGroupItem & { items: NavSubItem[] }
  pathname: string
  isMobile: boolean
  setOpenMobile: (open: boolean) => void
}) {
  const isGroupActive = React.useMemo(
    () =>
      group.items.some((sub) => {
        if (sub.href) {
          const clean = sub.href.split("?")[0]
          return pathname === clean || pathname.startsWith(`${clean}/`)
        }
        return sub.items?.some((leaf) => {
          const clean = leaf.href.split("?")[0]
          return pathname === clean || pathname.startsWith(`${clean}/`)
        })
      }),
    [group.items, pathname]
  )

  const [isOpen, setIsOpen] = React.useState<boolean>(
    () => isGroupActive || group.title === "پیامک‌ها"
  )

  React.useEffect(() => {
    if (isGroupActive) {
      setIsOpen(true)
    }
  }, [isGroupActive])

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger
          render={
            <SidebarMenuButton
              tooltip={group.title}
              isActive={isGroupActive}
              className="data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
            />
          }
        >
          <group.icon className="size-4" />
          <span>{group.title}</span>
          <ChevronRight className="ms-auto transition-transform duration-200 group-data-[open]/collapsible:rotate-90 rtl:-scale-x-100 rtl:group-data-[open]/collapsible:-rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {group.items.map((sub) => {
              if (sub.items && sub.items.length > 0) {
                return (
                  <SidebarMenuSubItem key={sub.title}>
                    <div className="py-1 text-[11px] font-semibold text-muted-foreground">
                      {sub.title}
                    </div>
                    <div className="space-y-0.5 ps-2">
                      {sub.items.map((leaf) => {
                        const cleanLeaf = leaf.href.split("?")[0]
                        const isLeafActive =
                          pathname === cleanLeaf ||
                          pathname.startsWith(`${cleanLeaf}/`)
                        return (
                          <SidebarMenuSubButton
                            key={leaf.title}
                            isActive={isLeafActive}
                            className="data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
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

              const cleanHref = (sub.href || "#").split("?")[0]
              const isSubActive =
                pathname === cleanHref ||
                pathname.startsWith(`${cleanHref}/`)

              return (
                <SidebarMenuSubItem key={sub.title}>
                  <SidebarMenuSubButton
                    isActive={isSubActive}
                    className="data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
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
  user,
  enabledModules,
}: {
  groups: NavGroupItem[]
  user: SidebarUserProp
  enabledModules?: string[]
}) {
  const pathname = usePathname()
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

  return (
    <SidebarGroup>
      <SidebarMenu>
        {visibleGroups.map((group) => (
          <NavCollapsibleGroupRow
            key={group.title}
            group={group}
            pathname={pathname}
            isMobile={isMobile}
            setOpenMobile={setOpenMobile}
          />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavFooterUser({ user }: { user: SidebarUserProp }) {
  const { isMobile } = useSidebar()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-[popup-open]:bg-sidebar-accent data-[popup-open]:text-sidebar-accent-foreground"
              />
            }
          >
            <Avatar className="size-8 rounded-lg">
              {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
              <AvatarFallback className="rounded-lg">
                {user.name.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-semibold">{user.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {user.jobTitle}
              </span>
            </div>
            <ChevronsUpDown className="ms-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "left"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href="/clinic-dashboard/settings/panel" />}>
                <CreditCard className="size-4" />
                وضعیت اشتراک
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/clinic-dashboard/settings/clinic-profile" />}>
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
  return (
    <Sidebar side="right" dir="rtl" collapsible="icon" {...props}>
      <SidebarHeader>
        <ClinicBrandHeader clinic={clinic} />
      </SidebarHeader>
      <SidebarContent className="space-y-2">
        <NavSingleList
          items={SINGLE_TOP_ITEMS}
          user={user}
          enabledModules={clinic.enabledModules}
        />
        <NavCollapsibleGroups
          groups={COLLAPSIBLE_GROUPS}
          user={user}
          enabledModules={clinic.enabledModules}
        />
        <NavSingleList
          items={SECONDARY_ITEMS}
          user={user}
          enabledModules={clinic.enabledModules}
        />
      </SidebarContent>
      <SidebarFooter>
        <NavFooterUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
