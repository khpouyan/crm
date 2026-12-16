import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { ClientPortalShell } from "@/components/client-portal/layout/client-portal-shell";

export const dynamic = "force-dynamic";

export default async function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const unreadCount = await prisma.clientNotification.count({
    where: {
      userId: user.id,
      isRead: false,
    },
  });

  return (
    <ClientPortalShell
      userName={user.fullName?.trim() || "کاربر گرامی"}
      userPhone={user.phone}
      unreadCount={unreadCount}
    >
      {children}
    </ClientPortalShell>
  );
}
