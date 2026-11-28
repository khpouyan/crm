// app/admin-dashboard/(dashboard)/clinics/[id]/page.tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ClinicProfile } from "@/components/admin-dashboard/ClinicProfile";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SingleClinicPage({ params }: PageProps) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);

  const clinic = await prisma.clinic.findUnique({
    where: { id: decodedId },
    include: {
      users: {
        where: { isOwner: true, deletedAt: null },
        include: { user: { select: { fullName: true, phone: true } } },
        take: 1,
      },
    },
  });

  if (!clinic) {
    notFound();
  }

  const owner = clinic.users[0];
  const nowMs = Date.now();
  const daysRemaining = clinic.planExpiresAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(clinic.planExpiresAt).getTime() - nowMs) / 86400000
        )
      )
    : 0;

  return (
    <div className="flex flex-1 flex-col" dir="rtl">
      <ClinicProfile
        initialData={{
          id: clinic.id,
          name: clinic.name,
          managerName: owner?.user?.fullName || "مدیر مرکز",
          registerPhone: owner?.user?.phone || "",
          officePhone: clinic.landlinePhone || "",
          province: clinic.province || "تهران",
          city: clinic.city || "تهران",
          address: clinic.address || "",
          website: clinic.website || "",
          currentPlan: clinic.currentPlan,
          daysRemaining,
          smsBalance: clinic.smsBalance,
        }}
      />
    </div>
  );
}
