// lib/auth/admin-session.ts
import { cookies } from "next/headers";
import { prisma } from "@/lib/core/prisma";

export const ADMIN_SESSION_COOKIE_NAME = "admin_session_token";

export async function getCurrentSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: {
          systemAdmins: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    cookieStore.delete(ADMIN_SESSION_COOKIE_NAME);
    return null;
  }

  const adminRecord = session.user?.systemAdmins?.[0];
  if (!adminRecord) {
    return null;
  }

  return {
    userId: session.user.id,
    fullName: session.user.fullName || "مدیرکل",
    phone: session.user.phone,
    adminId: adminRecord.id,
    level: adminRecord.level,
  };
}

export async function destroyAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;

  if (token) {
    await prisma.session.deleteMany({ where: { token } }).catch(() => {});
  }

  cookieStore.delete(ADMIN_SESSION_COOKIE_NAME);
}
