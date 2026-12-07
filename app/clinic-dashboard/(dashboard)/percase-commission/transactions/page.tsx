// app/clinic-dashboard/(dashboard)/percase-commission/transactions/page.tsx
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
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

  if (
    !ctx.clinicUser.isOwner &&
    !hasPermission(ctx.clinicUser, "finance.commission")
  ) {
    return (
      <div className="rounded-xl border bg-card p-6 text-center text-sm text-destructive">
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
        subServices: { select: { id: true, title: true }, orderBy: { title: "asc" } },
      },
      orderBy: { title: "asc" },
    }),
    prisma.clinicUser.findMany({
      where: { clinicId: ctx.clinicId, deletedAt: null },
      include: { user: { select: { fullName: true } } },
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
