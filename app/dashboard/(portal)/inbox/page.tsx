import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { InboxClient } from "@/components/client-portal/inbox/inbox-client";

export const dynamic = "force-dynamic";

export default async function ClientInboxPage() {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const [notifications, clientClinics] = await Promise.all([
    prisma.clientNotification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        clinicId: true,
        title: true,
        body: true,
        type: true,
        isRead: true,
        createdAt: true,
        clinic: { select: { name: true } },
      },
    }),
    prisma.client.findMany({
      where: { userId: user.id },
      select: {
        clinic: { select: { id: true, name: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          صندوق پیام‌ها و اعلان‌ها
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          تمام پیام‌ها، یادآوری نوبت‌ها و اعلان‌های ارسال‌شده از کلینیک‌های شما
        </p>
      </div>

      <InboxClient
        notifications={notifications.map((n) => ({
          id: n.id,
          clinicId: n.clinicId,
          clinicName: n.clinic?.name ?? null,
          title: n.title,
          body: n.body,
          type: n.type,
          isRead: n.isRead,
          createdAtIso: n.createdAt.toISOString(),
        }))}
        clinics={clientClinics.map((c) => c.clinic)}
      />
    </div>
  );
}
