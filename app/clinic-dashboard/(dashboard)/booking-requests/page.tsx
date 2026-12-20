import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { toJalali } from "@/lib/localization/jalali";
import {
  BookingRequestsClient,
  type BookingRequestRow,
} from "@/components/clinic-dashboard/appointments/booking-requests-client";

export const metadata = {
  title: "در انتظار نوبت‌دهی | پنل کلینیک",
};

function utcToJalaliStr(dt: Date | null): string | null {
  if (!dt) return null;
  const localRef = new Date(
    dt.getUTCFullYear(),
    dt.getUTCMonth(),
    dt.getUTCDate(),
    12,
    0,
    0
  );
  const j = toJalali(localRef);
  return `${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(
    2,
    "0"
  )}`;
}

export default async function BookingRequestsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const canAccess =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "appointments.view") ||
    hasPermission(ctx.clinicUser, "appointments.create") ||
    hasPermission(ctx.clinicUser, "appointments.edit");

  if (!canAccess) {
    redirect("/clinic-dashboard");
  }

  const [rows, servicesRows, staffRows, obSetting] = await Promise.all([
    prisma.bookingRequest.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: [{ createdAt: "desc" }],
      include: {
        client: {
          select: {
            id: true,
            fileNumber: true,
          },
        },
      },
      take: 250,
    }),
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: { title: "asc" },
      select: {
        id: true,
        title: true,
        subServices: {
          orderBy: { title: "asc" },
          select: { id: true, title: true },
        },
      },
    }),
    prisma.clinicUser.findMany({
      where: {
        clinicId: ctx.clinicId,
        deletedAt: null,
        isActive: true,
      },
      orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }],
      include: {
        user: { select: { fullName: true, phone: true } },
      },
    }),
    prisma.onlineBookingSetting.findUnique({
      where: { clinicId: ctx.clinicId },
      select: { is24Hours: true },
    }),
  ]);

  const requests: BookingRequestRow[] = rows.map((r) => ({
    id: r.id,
    clientId: r.clientId,
    clientFileNumber: r.client?.fileNumber ?? null,
    fullName: r.fullName,
    phone: r.phone,
    gender: r.gender,
    birthDateJalali: utcToJalaliStr(r.birthDate),
    nationalId: r.nationalId,
    channel: (r.channel || "ONLINE_BOOKING") as BookingRequestRow["channel"],
    requestedItems: Array.isArray(r.requestedItems)
      ? (r.requestedItems as unknown as BookingRequestRow["requestedItems"])
      : [],
    preferredDates: Array.isArray(r.preferredDates)
      ? (r.preferredDates as unknown as BookingRequestRow["preferredDates"])
      : [],
    notes: r.notes,
    status: r.status as BookingRequestRow["status"],
    contactOutcome:
      (r.contactOutcome as BookingRequestRow["contactOutcome"]) ?? null,
    contactLogs: Array.isArray(r.contactLogs)
      ? (r.contactLogs as unknown as BookingRequestRow["contactLogs"])
      : [],
    secretaryNote: r.secretaryNote,
    createdAtIso: r.createdAt.toISOString(),
  }));

  return (
    <BookingRequestsClient
      clinicName={ctx.clinic.name}
      initialRequests={requests}
      services={servicesRows}
      staffList={staffRows.map((st) => ({
        id: st.id,
        fullName: st.user.fullName || st.user.phone || st.jobTitle,
        jobTitle: st.jobTitle,
      }))}
      is24Hours={Boolean(obSetting?.is24Hours)}
    />
  );
}
