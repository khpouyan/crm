// app/clinic-dashboard/(dashboard)/percase-commission/transactions/page.tsx
import { unstable_noStore as noStore } from "next/cache";
import Link from "next/link";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";
import { Button } from "@/components/ui/button";
import { TransactionsClient } from "@/components/clinic-dashboard/percase-commission/transactions-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "کمیسیون و پرکیس — تراکنش‌ها | پنل کلینیک",
};

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  noStore();
  const ctx = await getCurrentClinicContext();
  if (!ctx) return null;

  const moduleEnabled = await hasClinicModuleAccess(ctx.clinicId, "commission");
  if (!moduleEnabled) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center"
        dir="rtl"
      >
        <div className="flex size-11 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
          <Lock className="size-5" />
        </div>
        <h1 className="text-base font-bold">ماژول کمیسیون و پرکیس فعال نیست</h1>
        <p className="max-w-md text-xs text-muted-foreground">
          دسترسی به گزارش تراکنش‌های کمیسیون و پرکیس نیازمند فعال بودن ماژول
          کمیسیون در اشتراک کلینیک است.
        </p>
        <Button
          type="button"
          size="sm"
          nativeButton={false}
          render={<Link href="/clinic-dashboard/settings/clinic-profile" />}
        >
          مشاهده وضعیت اشتراک و ماژول‌ها
        </Button>
      </div>
    );
  }

  if (
    !ctx.clinicUser.isOwner &&
    !hasPermission(ctx.clinicUser, "finance.commission")
  ) {
    return (
      <div
        className="rounded-xl border bg-card p-6 text-center text-sm text-destructive"
        dir="rtl"
      >
        شما مجوز دسترسی به گزارش تراکنش‌های کمیسیون و پرکیس را ندارید.
      </div>
    );
  }

  const sp = await searchParams;

  const [services, staffOptions] = await Promise.all([
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      select: {
        id: true,
        title: true,
        subServices: {
          select: { id: true, title: true },
          orderBy: { title: "asc" },
        },
      },
      orderBy: { title: "asc" },
    }),
    prisma.clinicUser.findMany({
      where: { clinicId: ctx.clinicId, deletedAt: null },
      select: {
        id: true,
        jobTitle: true,
        canBeTherapist: true,
        canBeAssistant: true,
        canBeReferrer: true,
        user: { select: { fullName: true } },
      },
      orderBy: [{ jobTitle: "asc" }, { user: { fullName: "asc" } }],
    }),
  ]);

  return (
    <TransactionsClient
      initialFromIso={sp.from || null}
      initialToIso={sp.to || null}
      services={services.map((s) => ({
        id: s.id,
        title: s.title,
        subServices: s.subServices.map((ss) => ({ id: ss.id, title: ss.title })),
      }))}
      staffOptions={staffOptions.map((m) => ({
        value: m.id,
        label: m.user.fullName || m.jobTitle || "پرسنل",
        canBeTherapist: m.canBeTherapist,
        canBeAssistant: m.canBeAssistant,
        canBeReferrer: m.canBeReferrer,
      }))}
    />
  );
}
