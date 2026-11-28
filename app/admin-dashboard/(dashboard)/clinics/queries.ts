// app/admin-dashboard/(dashboard)/clinics/queries.ts
import { prisma } from "@/lib/prisma";
import type { ClinicUser, PlanType } from "@/components/admin-dashboard/ClinicsManagementList";

function mapPlanTier(plan: string): PlanType {
  if (plan === "CLINIC") return "clinic";
  if (plan === "OFFICE") return "office";
  return "free";
}

export async function getAdminClinicsList(): Promise<ClinicUser[]> {
  const rows = await prisma.clinic.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      users: {
        where: { isOwner: true, deletedAt: null },
        include: {
          user: {
            select: { fullName: true, phone: true },
          },
        },
        take: 1,
      },
    },
  });

  const nowMs = Date.now();

  return rows.map((clinic) => {
    const owner = clinic.users[0];
    const daysRemaining = clinic.planExpiresAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(clinic.planExpiresAt).getTime() - nowMs) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 0;

    return {
      id: clinic.id,
      fullName: owner?.user?.fullName || "مدیر مرکز",
      centerName: clinic.name,
      phoneNumber: owner?.user?.phone || clinic.landlinePhone || "—",
      plan: mapPlanTier(clinic.currentPlan),
      daysRemaining,
      city: clinic.city || "نامشخص",
    };
  });
}
