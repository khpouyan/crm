// app/clinic-dashboard/(dashboard)/layout.tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { getClinicEnabledModuleKeys } from "@/lib/clinic-permissions";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ClinicSidebar } from "@/components/clinic-dashboard/common/clinic-sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import { UserAppearanceSync } from "@/components/clinic-dashboard/common/user-appearance-sync";
import { DashboardScrollStyle } from "@/components/clinic-dashboard/common/dashboard-scrollbar-style";

export default async function ClinicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  const [
    enabledModules,
    clinicPlanData,
    pendingBookingRequestsCount,
    cancelRescheduleRequestsCount,
  ] = await Promise.all([
    getClinicEnabledModuleKeys(ctx.clinicId),
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: {
        planExpiresAt: true,
        activePlan: { select: { name: true } },
      },
    }),
    prisma.bookingRequest.count({
      where: {
        clinicId: ctx.clinicId,
        status: { in: ["PENDING", "CONTACTED"] },
      },
    }),
    prisma.appointment.count({
      where: {
        clinicId: ctx.clinicId,
        clientCancelRequestedAt: { not: null },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    }),
  ]);

  const daysRemaining = clinicPlanData?.planExpiresAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(clinicPlanData.planExpiresAt).getTime() - Date.now()) /
            86400000
        )
      )
    : 0;

  const sidebarUser = {
    name: ctx.fullName || "کاربر کلینیک",
    phone: ctx.phone,
    avatar: ctx.clinicUser.avatarUrl || "",
    jobTitle: ctx.clinicUser.isOwner ? "مدیر کلینیک" : ctx.clinicUser.jobTitle,
    isOwner: ctx.clinicUser.isOwner,
    permissions: ctx.clinicUser.permissions,
  };

  const sidebarClinic = {
    name: ctx.clinic.name,
    planName: clinicPlanData?.activePlan?.name || "بدون پلن فعال",
    daysRemaining,
    enabledModules,
    activeClinicUserId: ctx.clinicUserId,
    availableClinics: ctx.availableClinics,
    pendingBookingRequestsCount,
    cancelRescheduleRequestsCount,
  };

  return (
    <SidebarProvider>
      <UserAppearanceSync userId={ctx.clinicUserId} />
      <DashboardScrollStyle />
      <ClinicSidebar clinic={sidebarClinic} user={sidebarUser} />
      <SidebarInset className="flex h-dvh min-w-0 flex-col overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3 md:px-4">
          <SidebarTrigger />
          <div className="ms-auto flex items-center gap-2">
            <Link
              href="/clinic-dashboard/ai-assistant"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Sparkles className="size-4 text-primary" />
              <span className="hidden sm:inline">دستیار هوشمند</span>
            </Link>
            <ModeToggle />
          </div>
        </header>
        <div
          className="dashboard-scroll-area flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden p-0 md:p-6"
          dir="rtl"
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
