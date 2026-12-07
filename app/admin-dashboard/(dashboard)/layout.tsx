// app/admin-dashboard/(dashboard)/layout.tsx
import { redirect } from "next/navigation";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin-dashboard/common/admin-sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";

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

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <div className="ms-auto flex items-center gap-2">
            <ModeToggle />
          </div>
        </header>

        <div className="flex flex-1 flex-col p-4 md:p-6" dir="rtl">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
