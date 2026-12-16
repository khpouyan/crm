"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useTheme } from "next-themes";
import {
  Bell,
  Building2,
  Home,
  LogOut,
  Moon,
  Sun,
  UserCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LiquidGlassTabBar,
  type LiquidGlassTabItem,
} from "@/components/ui/liquid-glass-tab-bar";
import { cn } from "@/lib/core/utils";
import { toPersianDigits } from "@/lib/localization/persian-date";
import { logoutClientAction } from "@/app/dashboard/(auth)/login/actions";

interface ClientPortalShellProps {
  userName: string;
  userPhone: string;
  unreadCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "خانه", icon: Home, exact: true },
  { href: "/dashboard/clinics", label: "کلینیک‌ها", icon: Building2, exact: false },
  { href: "/dashboard/inbox", label: "پیام‌ها", icon: Bell, exact: false },
  { href: "/dashboard/profile", label: "پروفایل", icon: UserCircle2, exact: false },
];

export function ClientPortalShell({
  userName,
  userPhone,
  unreadCount,
  children,
}: ClientPortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isActiveRoute = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeTabIndex = useMemo(() => {
    const found = NAV_ITEMS.findIndex((item) =>
      isActiveRoute(item.href, item.exact)
    );
    return found >= 0 ? found : 0;
  }, [pathname]);

  const mobileTabItems: LiquidGlassTabItem[] = useMemo(
    () =>
      NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const badgeText =
          item.href === "/dashboard/inbox" && unreadCount > 0
            ? unreadCount > 9
              ? "۹+"
              : toPersianDigits(String(unreadCount))
            : null;

        return {
          id: item.href,
          label: item.label,
          icon: <Icon className="size-5" />,
          badge: badgeText,
        };
      }),
    [unreadCount]
  );

  const handleToggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const handleLogout = () => {
    startTransition(async () => {
      await logoutClientAction();
    });
  };

  return (
    <div dir="rtl" className="min-h-dvh bg-muted/30 text-foreground">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-border bg-card lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
              ک
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">پرتال مراجعین</p>
              <p className="text-xs text-muted-foreground">کلینیتو</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="size-4 shrink-0" />
                  {item.label}
                </span>
                {item.href === "/dashboard/inbox" && unreadCount > 0 && (
                  <Badge variant="destructive" className="h-5 px-1.5 text-[11px]">
                    {toPersianDigits(String(unreadCount))}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="mb-2 rounded-xl bg-muted/60 px-3 py-2">
            <p className="truncate text-sm font-medium">{userName}</p>
            <p className="font-mono text-xs text-muted-foreground" dir="ltr">
              {toPersianDigits(userPhone)}
            </p>
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={handleLogout}
            disabled={isPending}
          >
            <LogOut className="size-4" />
            {isPending ? "در حال خروج..." : "خروج از حساب"}
          </Button>
        </div>
      </aside>

      {/* Unified Top Header (Mobile + Desktop) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur lg:ms-64 lg:h-16 lg:px-8">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              ک
            </div>
            <span className="text-sm font-bold">پرتال مراجعین</span>
          </Link>
          <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
            خوش آمدید، <strong className="text-foreground">{userName}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleToggleTheme}
            aria-label="تغییر حالت روشن و تیره"
            className="size-9 text-muted-foreground hover:text-foreground"
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </Button>

          <Link
            href="/dashboard/inbox"
            className="relative inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="صندوق پیام‌ها"
          >
            <Bell className="size-5" />
            {unreadCount > 0 && (
              <span className="absolute end-1 top-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                {unreadCount > 9 ? "۹+" : toPersianDigits(String(unreadCount))}
              </span>
            )}
          </Link>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            disabled={isPending}
            aria-label="خروج از حساب"
            className="size-9 text-muted-foreground hover:text-destructive lg:hidden"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 lg:ms-64 lg:px-8 lg:pb-10 lg:pt-8">
        {children}
      </main>

      {/* Mobile Floating Liquid Glass Bottom Navigation */}
      <nav
        aria-label="ناوبری موبایل"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <LiquidGlassTabBar
          items={mobileTabItems}
          activeIndex={activeTabIndex}
          onChange={(idx) => {
            const target = NAV_ITEMS[idx];
            if (target && target.href !== pathname) {
              router.push(target.href);
            }
          }}
        />
      </nav>
    </div>
  );
}
