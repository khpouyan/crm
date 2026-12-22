// app/admin-dashboard/(dashboard)/layout.tsx
import { redirect } from "next/navigation";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin-dashboard/common/admin-sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";
import { DashboardScrollStyle } from "@/components/clinic-dashboard/common/dashboard-scrollbar-style";
import { prisma } from "@/lib/core/prisma";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentSuperAdmin();
  if (!admin) {
    redirect("/admin-dashboard/login");
  }

  const pendingWebPushTemplatesCount = await prisma.webPushTemplate.count({
    where: { approvalStatus: "PendingReview" },
  });

  return (
    <SidebarProvider>
      <DashboardScrollStyle />
      <AdminSidebar pendingWebPushTemplatesCount={pendingWebPushTemplatesCount} />
      <SidebarInset className="flex h-dvh min-w-0 flex-col overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <div className="ms-auto flex items-center gap-2">
            <ModeToggle />
          </div>
        </header>

        <div
          className="dashboard-scroll-area flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden p-4 md:p-6"
          dir="rtl"
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}