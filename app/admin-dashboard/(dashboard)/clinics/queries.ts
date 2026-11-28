// app/admin-dashboard/(dashboard)/clinics/queries.ts
import { prisma } from "@/lib/prisma";
import type { ClinicUser } from "@/components/admin-dashboard/ClinicsManagementList";

export async function getAdminClinicsList(): Promise<ClinicUser[]> {
  const rows = await prisma.clinic.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      activePlan: {
        select: { id: true, name: true },
      },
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
      planName: clinic.activePlan?.name || "بدون پلن",
      daysRemaining,
      city: clinic.city || "نامشخص",
    };
  });
}
