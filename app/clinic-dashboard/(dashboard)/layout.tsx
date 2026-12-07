// app/clinic-dashboard/(dashboard)/layout.tsx
import { redirect } from "next/navigation";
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

export default async function ClinicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  const [enabledModules, clinicPlanData] = await Promise.all([
    getClinicEnabledModuleKeys(ctx.clinicId),
    prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: {
        planExpiresAt: true,
        activePlan: { select: { name: true } },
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
  };

  return (
    <SidebarProvider>
      <UserAppearanceSync userId={ctx.clinicUserId} />
      {/* سایدبار سراسری کلینیک با اعمال سطح دسترسی و ماژول‌های پلن */}
      <ClinicSidebar clinic={sidebarClinic} user={sidebarUser} />
      {/* ناحیه محتوای متغیر صفحات (تمام‌عرض در موبایل) */}
      <SidebarInset className="min-w-0 overflow-x-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3 md:px-4">
          <SidebarTrigger />
          <div className="ms-auto flex items-center gap-2">
            <ModeToggle />
          </div>
        </header>
        <div className="flex flex-1 flex-col p-0 md:p-6" dir="rtl">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
