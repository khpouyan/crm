import { Building2, Bell, Wallet } from "lucide-react";
import { redirect } from "next/navigation";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { calculateProfileCompleteness } from "@/lib/domain/client-portal/profile-completeness";
import { Card, CardContent } from "@/components/ui/card";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toPersianDigits } from "@/lib/localization/persian-date";
import { ProfileProgressCard } from "@/components/client-portal/dashboard/profile-progress-card";
import { NextAppointmentCard } from "@/components/client-portal/dashboard/next-appointment-card";
import { DashboardClinicsPreview } from "@/components/client-portal/dashboard/dashboard-clinics-preview";

export const dynamic = "force-dynamic";

export default async function ClientDashboardHomePage() {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);

  const [clientProfiles, nextAppointment, unreadNotificationsCount] =
    await Promise.all([
      prisma.client.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          clinicId: true,
          walletBalance: true,
          profileRewardClaimedAt: true,
          clinic: {
            select: {
              id: true,
              name: true,
              city: true,
              clientPortalConfig: true,
            },
          },
          _count: {
            select: { providedServices: true },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.appointment.findFirst({
        where: {
          client: { userId: user.id },
          date: { gte: todayUtc },
          status: {
            in: [
              AppointmentStatus.PENDING,
              AppointmentStatus.CONFIRMED,
              AppointmentStatus.IN_PROGRESS,
            ],
          },
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        select: {
          id: true,
          clinicId: true,
          date: true,
          startTime: true,
          status: true,
          clinic: { select: { name: true } },
          service: { select: { title: true } },
          subService: { select: { title: true } },
          therapist: {
            select: {
              jobTitle: true,
              user: { select: { fullName: true } },
            },
          },
        },
      }),
      prisma.clientNotification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

  const totalWalletBalance = clientProfiles.reduce(
    (sum, item) => sum + (item.walletBalance || 0),
    0
  );

  const hasRewardEligibleClinic = clientProfiles.some((cp) => {
    const cfg =
      cp.clinic.clientPortalConfig &&
      typeof cp.clinic.clientPortalConfig === "object"
        ? (cp.clinic.clientPortalConfig as Record<string, unknown>)
        : {};
    return Boolean(cfg.profileRewardEnabled) && !cp.profileRewardClaimedAt;
  });

  const completeness = calculateProfileCompleteness(user);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          سلام، {user.fullName?.trim() || "کاربر گرامی"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          خلاصه نوبت‌ها، کیف پول و خدمات کلینیک‌های شما در یک نگاه
        </p>
      </div>

      <ProfileProgressCard
        percentage={completeness.percentage}
        missingLabels={completeness.missingFields.map((f) => f.label)}
        hasRewardEligibleClinic={hasRewardEligibleClinic}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-border/80 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">کلینیک‌های فعال</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {toPersianDigits(String(clientProfiles.length))}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">مجموع کیف پول‌ها</p>
              <p className="mt-1 flex items-center gap-1 text-xl font-bold tabular-nums">
                {toPersianDigits(totalWalletBalance.toLocaleString("en-US"))}
                <TomanIcon className="size-4 text-muted-foreground" />
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Wallet className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">پیام‌های خوانده‌نشده</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {toPersianDigits(String(unreadNotificationsCount))}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Bell className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <NextAppointmentCard
          appointment={
            nextAppointment
              ? {
                  id: nextAppointment.id,
                  clinicId: nextAppointment.clinicId,
                  clinicName: nextAppointment.clinic.name,
                  serviceTitle: nextAppointment.service.title,
                  subServiceTitle: nextAppointment.subService?.title,
                  therapistName:
                    nextAppointment.therapist?.user.fullName ||
                    nextAppointment.therapist?.jobTitle,
                  date: nextAppointment.date,
                  startTime: nextAppointment.startTime,
                  status: nextAppointment.status,
                }
              : null
          }
        />

        <DashboardClinicsPreview
          clinics={clientProfiles.map((cp) => ({
            clinicId: cp.clinicId,
            clinicName: cp.clinic.name,
            city: cp.clinic.city,
            walletBalance: cp.walletBalance,
            servicesCount: cp._count.providedServices,
          }))}
        />
      </div>
    </div>
  );
}
