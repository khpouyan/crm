"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BellRing,
  ChartColumn,
  ChevronRight,
  ChevronsUpDown,
  Cpu,
  CreditCard,
  Layers,
  LifeBuoy,
  LogOut,
  MessageCircleCheck,
  Settings2,
  SquareTerminal,
  User,
} from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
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
import { cn } from "@/lib/core/utils"

export const adminSidebarData = {
  user: {
    name: "پویان خیراندیش",
    email: "kh.pouyan@gmail.com",
    avatar: "/avatars/shadcn.jpg",
  },
  teams: [
    { name: "پویان خیراندیش", logo: User, userRole: "مدیرکل" },
  ],
  dashboard: [
    { name: "داشبورد", icon: ChartColumn, href: "/admin-dashboard" },
    { name: "پلن‌ها و ماژول‌ها", icon: Layers, href: "/admin-dashboard/plans" },
    { name: "مدل‌ها و پروایدرهای AI", icon: Cpu, href: "/admin-dashboard/ai-models" },
    { name: "پشتیبانی و تیکت‌ها", icon: LifeBuoy, href: "/admin-dashboard/tickets" },
  ],
  navMain: [
    {
      title: "مدیریت کاربران",
      icon: SquareTerminal,
      defaultOpen: false,
      items: [
        { title: "کلینیک ها", href: "/admin-dashboard/clinics" },
        { title: "افزودن مرکز جدید", href: "/admin-dashboard/clinics?new=1" },
        { title: "کلاینت ها", href: "/admin-dashboard/clinics?tab=clients" },
        { title: "افزودن مدیر جدید", href: "/admin-dashboard/clinics?new=1&tab=owner" },
      ],
    },
    {
      title: "پنل وب‌پوش",
      icon: BellRing,
      defaultOpen: false,
      items: [
        { title: "دسته‌بندی و دکمه‌ها", href: "/admin-dashboard/web-push/categories" },
        {
          title: "مدیریت و تایید الگوها",
          href: "/admin-dashboard/web-push/templates",
          badgeKey: "pendingWebPushTemplates" as const,
        },
      ],
    },
    {
      title: "پنل پیامکی",
      icon: MessageCircleCheck,
      defaultOpen: false,
      items: [
        { title: "موجودی و حساب", href: "/admin-dashboard/sms" },
        { title: "مدیریت الگوها", href: "/admin-dashboard/sms/templates" },
        { title: "دسته‌بندی و دکمه‌ها", href: "/admin-dashboard/sms/categories" },
      ],
    },
    {
      title: "درگاه پرداخت",
      icon: CreditCard,
      defaultOpen: false,
      items: [
        { title: "تراکنش‌ها", href: "/admin-dashboard/payments/transactions" },
        { title: "تسویه‌حساب", href: "/admin-dashboard/payments/settlements" },
        { title: "گزارش مالی", href: "/admin-dashboard/payments/reports" },
      ],
    },
    {
      title: "تنظیمات",
      icon: Settings2,
      defaultOpen: false,
      items: [
        { title: "عمومی", href: "/admin-dashboard/settings/general" },
        { title: "تیم و دسترسی‌ها", href: "/admin-dashboard/settings/team" },
        { title: "صورت‌حساب", href: "/admin-dashboard/settings/billing" },
      ],
    },
  ],
}

const ACTIVE_ITEM_CLASS =
  "relative bg-primary/15 text-primary font-semibold hover:bg-primary/20 before:content-[''] before:absolute before:inset-y-1.5 before:start-0 before:w-1 before:rounded-full before:bg-primary dark:bg-primary/25 dark:text-foreground dark:hover:bg-primary/30"

const INACTIVE_ITEM_CLASS =
  "relative bg-transparent text-sidebar-foreground/85 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground dark:text-sidebar-foreground/85 dark:hover:text-sidebar-foreground"

function TeamSwitcher({ teams = adminSidebarData.teams }: { teams?: typeof adminSidebarData.teams }) {
  const [activeTeam] = React.useState(teams[0])

  if (!activeTeam) return null

  return (
    <SidebarMenu>
      <SidebarMenuItem className="p-1">
        <div className="flex items-center gap-2.5 rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-2 transition-colors">
          <div className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <activeTeam.logo className="size-4" />
          </div>
          <div className="grid min-w-0 flex-1 text-start leading-tight">
            <span className="truncate text-sm font-bold text-sidebar-foreground">
              {activeTeam.name}
            </span>
            <span className="truncate text-[11px] font-medium text-muted-foreground">
              {activeTeam.userRole}
            </span>
          </div>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function NavDashboard({ dashboard = adminSidebarData.dashboard }: { dashboard?: typeof adminSidebarData.dashboard }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarGroup className="py-1">
      <SidebarGroupLabel className="px-3 text-[11px] font-semibold text-muted-foreground">
        دسترسی سریع
      </SidebarGroupLabel>
      <SidebarMenu className="gap-1">
        {dashboard.map((item) => {
          const isActive =
            item.href === "/admin-dashboard"
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`)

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
                    href={item.href || "#"}
                    onClick={() => isMobile && setOpenMobile(false)}
                  />
                }
              >
                {item.icon ? <item.icon className="size-4 shrink-0" /> : null}
                <span className="truncate font-medium">{item.name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function AdminCollapsibleGroupRow({
  item,
  pathname,
  isMobile,
  setOpenMobile,
  pendingWebPushTemplatesCount = 0,
}: {
  item: (typeof adminSidebarData.navMain)[number]
  pathname: string
  isMobile: boolean
  setOpenMobile: (open: boolean) => void
  pendingWebPushTemplatesCount?: number
}) {
  const allGroupHrefs = React.useMemo(
    () => item.items.map((sub) => sub.href.split("?")[0]),
    [item.items]
  )

  const hasActiveChild = React.useMemo(
    () =>
      allGroupHrefs.some(
        (href) => pathname === href || pathname.startsWith(`${href}/`)
      ),
    [allGroupHrefs, pathname]
  )

  const [isOpen, setIsOpen] = React.useState<boolean>(
    () => hasActiveChild || Boolean(item.defaultOpen) || pendingWebPushTemplatesCount > 0
  )

  React.useEffect(() => {
    if (hasActiveChild) {
      setIsOpen(true)
    } else if (!item.defaultOpen) {
      setIsOpen(false)
    }
  }, [hasActiveChild, item.defaultOpen])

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
              tooltip={item.title}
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
          {item.icon ? <item.icon className="size-4 shrink-0" /> : null}
          <span className="truncate font-medium">{item.title}</span>
          {item.title === "پنل وب‌پوش" && pendingWebPushTemplatesCount > 0 && (
            <Badge
              variant="destructive"
              className="ms-1 h-5 min-w-5 justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums"
            >
              {pendingWebPushTemplatesCount.toLocaleString("fa-IR")}
            </Badge>
          )}
          <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[open]/collapsible:rotate-90 rtl:-scale-x-100 rtl:group-data-[open]/collapsible:-rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub className="me-3.5 ms-0 mt-1 space-y-1 border-e border-sidebar-border border-s-0 pe-2.5 ps-0">
            {item.items.map((subItem) => {
              const cleanHref = subItem.href.split("?")[0]
              const hasMoreSpecificSibling = allGroupHrefs.some(
                (other) =>
                  other !== cleanHref &&
                  other.startsWith(`${cleanHref}/`) &&
                  (pathname === other || pathname.startsWith(`${other}/`))
              )
              const isSubActive =
                pathname === cleanHref ||
                (!hasMoreSpecificSibling && pathname.startsWith(`${cleanHref}/`))

              const badgeCount =
                "badgeKey" in subItem &&
                subItem.badgeKey === "pendingWebPushTemplates"
                  ? pendingWebPushTemplatesCount
                  : 0

              return (
                <SidebarMenuSubItem key={subItem.title}>
                  <SidebarMenuSubButton
                    isActive={isSubActive}
                    className={cn(
                      "h-8 rounded-md px-2.5 text-xs transition-colors duration-150",
                      isSubActive ? ACTIVE_ITEM_CLASS : INACTIVE_ITEM_CLASS
                    )}
                    render={
                      <Link
                        href={subItem.href}
                        onClick={() => isMobile && setOpenMobile(false)}
                      >
                        <span className="truncate">{subItem.title}</span>
                        {badgeCount > 0 && (
                          <Badge
                            variant="destructive"
                            className="ms-auto h-4 min-w-4 justify-center rounded-full px-1 text-[10px] font-bold tabular-nums"
                          >
                            {badgeCount.toLocaleString("fa-IR")}
                          </Badge>
                        )}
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

function NavMain({
  items = adminSidebarData.navMain,
  pendingWebPushTemplatesCount = 0,
}: {
  items?: typeof adminSidebarData.navMain
  pendingWebPushTemplatesCount?: number
}) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarGroup className="py-1">
      <SidebarGroupLabel className="px-3 text-[11px] font-semibold text-muted-foreground">
        مدیریت و عملیات
      </SidebarGroupLabel>
      <SidebarMenu className="gap-1">
        {items.map((item) => (
          <AdminCollapsibleGroupRow
            key={item.title}
            item={item}
            pathname={pathname}
            isMobile={isMobile}
            setOpenMobile={setOpenMobile}
            pendingWebPushTemplatesCount={pendingWebPushTemplatesCount}
          />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavUser({ user = adminSidebarData.user }: { user?: typeof adminSidebarData.user }) {
  const { isMobile } = useSidebar()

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
              {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
              <AvatarFallback className="rounded-lg bg-primary/15 font-semibold text-primary dark:text-foreground">
                PL
              </AvatarFallback>
            </Avatar>
            <div className="grid min-w-0 flex-1 text-start text-sm leading-tight">
              <span className="truncate font-semibold text-sidebar-foreground">{user.name}</span>
              <span className="truncate text-[11px] text-muted-foreground">{user.email}</span>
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
              <DropdownMenuItem>
                <CreditCard className="size-4" />
                صورت‌حساب
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings2 className="size-4" />
                تنظیمات
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">
              <LogOut className="size-4" />
              خروج از حساب
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export interface AdminSidebarProps extends React.ComponentProps<typeof Sidebar> {
  sidebarData?: typeof adminSidebarData
  pendingWebPushTemplatesCount?: number
}

export function AdminSidebar({
  sidebarData = adminSidebarData,
  pendingWebPushTemplatesCount = 0,
  ...props
}: AdminSidebarProps) {
  return (
    <Sidebar side="right" dir="rtl" collapsible="icon" {...props}>
      <SidebarHeader className="border-b border-sidebar-border pb-2">
        <TeamSwitcher teams={sidebarData.teams} />
      </SidebarHeader>
      <SidebarContent className="no-scrollbar space-y-1 py-2">
        <NavDashboard dashboard={sidebarData.dashboard} />
        <NavMain
          items={sidebarData.navMain}
          pendingWebPushTemplatesCount={pendingWebPushTemplatesCount}
        />
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border pt-2">
        <NavUser user={sidebarData.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
