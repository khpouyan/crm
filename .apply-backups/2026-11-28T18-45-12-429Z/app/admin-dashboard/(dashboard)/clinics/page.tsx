// app/admin-dashboard/(dashboard)/clinics/page.tsx
import { prisma } from "@/lib/prisma";
import {
  ClinicsManagementList,
  type ClinicUser,
  type PlanType,
} from "@/components/admin-dashboard/ClinicsManagementList";

export const dynamic = "force-dynamic";

function mapPlanToUi(plan: string): PlanType {
  if (plan === "CLINIC") return "clinic";
  if (plan === "OFFICE") return "office";
  return "free";
}

export default async function ClinicsPage() {
  const rows = await prisma.clinic.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      users: {
        where: { isOwner: true, deletedAt: null },
        include: { user: { select: { fullName: true, phone: true } } },
        take: 1,
      },
    },
  });

  const nowMs = Date.now();
  const clinics: ClinicUser[] = rows.map((c) => {
    const owner = c.users[0];
    const diffDays = c.planExpiresAt
      ? Math.max(
          0,
          Math.ceil((new Date(c.planExpiresAt).getTime() - nowMs) / 86400000)
        )
      : 0;

    return {
      id: c.id,
      fullName: owner?.user?.fullName || "مدیر مرکز",
      centerName: c.name,
      phoneNumber: owner?.user?.phone || c.landlinePhone || "—",
      plan: mapPlanToUi(c.currentPlan),
      daysRemaining: diffDays,
      city: c.city || "نامشخص",
    };
  });

  return <ClinicsManagementList initialClinics={clinics} />;
}
