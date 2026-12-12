// components/admin-dashboard/AdminSidebar.tsx
"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ChartColumn,
  ChevronRight,
  ChevronsUpDown,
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
    { name: "پشتیبانی و تیکت‌ها", icon: LifeBuoy, href: "/admin-dashboard/tickets" },
  ],
  navMain: [
    {
      title: "مدیریت کاربران",
      icon: SquareTerminal,
      isActive: true,
      items: [
        { title: "کلینیک ها", href: "/admin-dashboard/clinics" },
        { title: "افزودن مرکز جدید", href: "/admin-dashboard/clinics?new=1" },
        { title: "کلاینت ها", href: "/admin-dashboard/clinics" },
        { title: "افزودن مدیر جدید", href: "/admin-dashboard/clinics?new=1" },
      ],
    },
    {
      title: "پنل پیامکی",
      icon: MessageCircleCheck,
      items: [
        { title: "موجودی و حساب", href: "/admin-dashboard/sms" },
        { title: "مدیریت الگوها", href: "/admin-dashboard/sms/templates" },
        { title: "دسته‌بندی و دکمه‌ها", href: "/admin-dashboard/sms/categories" },
      ],
    },
    {
      title: "درگاه پرداخت",
      icon: CreditCard,
      items: [
        { title: "تراکنش‌ها", href: "/admin-dashboard/clinics" },
        { title: "تسویه‌حساب", href: "/admin-dashboard/clinics" },
        { title: "گزارش مالی", href: "/admin-dashboard/clinics" },
      ],
    },
    {
      title: "تنظیمات",
      icon: Settings2,
      items: [
        { title: "عمومی", href: "/admin-dashboard" },
        { title: "تیم و دسترسی‌ها", href: "/admin-dashboard/clinics" },
        { title: "صورت‌حساب", href: "/admin-dashboard/clinics" },
      ],
    },
  ],
}

function TeamSwitcher({ teams = adminSidebarData.teams }: { teams?: typeof adminSidebarData.teams }) {
  const [activeTeam] = React.useState(teams[0])

  if (!activeTeam) return null

  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex gap-2 p-1">
        <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <activeTeam.logo className="size-4" />
        </div>
        <div className="grid flex-1 text-start text-sm leading-tight">
          <span className="truncate font-semibold">{activeTeam.name}</span>
          <span className="truncate text-xs text-muted-foreground">{activeTeam.userRole}</span>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function NavDashboard({ dashboard = adminSidebarData.dashboard }: { dashboard?: typeof adminSidebarData.dashboard }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarMenu>
      {dashboard.map((item) => {
        const isActive =
          item.href === "/admin-dashboard"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`)

        return (
          <SidebarMenuItem className="px-3" key={item.name}>
            <SidebarMenuButton
              tooltip={item.name}
              isActive={isActive}
              render={
                <Link
                  href={item.href || "#"}
                  onClick={() => isMobile && setOpenMobile(false)}
                />
              }
            >
              {item.icon ? <item.icon className="size-4" /> : null}
              <span className="font-medium">{item.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}

function NavMain({ items = adminSidebarData.navMain }: { items?: typeof adminSidebarData.navMain }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarGroup>
      <SidebarMenu>
        {items.map((item) => (
          <Collapsible
            key={item.title}
            defaultOpen={item.isActive}
            className="group/collapsible"
          >
            <SidebarMenuItem>
              <CollapsibleTrigger
                render={<SidebarMenuButton tooltip={item.title} />}
              >
                {item.icon ? <item.icon className="size-4" /> : null}
                <span>{item.title}</span>
                <ChevronRight className="ms-auto transition-transform duration-200 group-data-[open]/collapsible:rotate-90 rtl:-scale-x-100 rtl:group-data-[open]/collapsible:-rotate-90" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {item.items.map((subItem) => {
                    const cleanHref = subItem.href.split("?")[0]
                    return (
                      <SidebarMenuSubItem key={subItem.title}>
                        <SidebarMenuSubButton
                          isActive={pathname === cleanHref}
                          render={
                            <Link
                              href={subItem.href}
                              onClick={() => isMobile && setOpenMobile(false)}
                            >
                              {subItem.title}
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
                className="data-[popup-open]:bg-sidebar-accent data-[popup-open]:text-sidebar-accent-foreground"
              />
            }
          >
            <Avatar className="size-8 rounded-lg">
              <AvatarImage src={user.avatar} alt={user.name} />
              <AvatarFallback className="rounded-lg">PL</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-semibold">{user.name}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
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
}

export function AdminSidebar({ sidebarData = adminSidebarData, ...props }: AdminSidebarProps) {
  return (
    <Sidebar side="right" dir="rtl" collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={sidebarData.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavDashboard dashboard={sidebarData.dashboard} />
        <NavMain items={sidebarData.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={sidebarData.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
