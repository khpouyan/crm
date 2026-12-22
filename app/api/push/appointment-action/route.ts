import { NextRequest, NextResponse } from "next/server";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentClientUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      appointmentId?: string;
      clinicId?: string;
      action?: "CONFIRM";
    };

    if (!body.appointmentId || body.action !== "CONFIRM") {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const appt = await prisma.appointment.findFirst({
      where: {
        id: body.appointmentId,
        ...(body.clinicId ? { clinicId: body.clinicId } : {}),
        client: { userId: user.id },
      },
      select: { id: true, status: true },
    });

    if (!appt) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (
      appt.status === AppointmentStatus.PENDING ||
      appt.status === AppointmentStatus.CONFIRMED
    ) {
      await prisma.appointment.update({
        where: { id: appt.id },
        data: {
          status: AppointmentStatus.CONFIRMED,
          clientConfirmedAt: new Date(),
          clientCancelRequestedAt: null,
          clientCancelReason: null,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("push appointment-action error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
