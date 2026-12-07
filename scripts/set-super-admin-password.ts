// scripts/set-super-admin-password.ts
import "dotenv/config";
import crypto from "crypto";
import { prisma } from "../lib/core/prisma";

function hashPasswordScrypt(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function normalizePhone(raw: string): string {
  const digits = raw
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/\D/g, "");

  if (digits.startsWith("989") && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

async function main() {
  const rawPhone = process.argv[2];
  const plainPassword = process.argv[3];
  const fullName = process.argv[4] || "مدیرکل سیستم";

  if (!rawPhone || !plainPassword) {
    console.error(
      "Usage: npx tsx scripts/set-super-admin-password.ts <09xxxxxxxxx> <newPassword> [fullName]"
    );
    process.exit(1);
  }

  const phone = normalizePhone(rawPhone);
  const hashedPassword = hashPasswordScrypt(plainPassword);

  const user = await prisma.user.upsert({
    where: { phone },
    update: {
      password: hashedPassword,
      fullName,
    },
    create: {
      phone,
      password: hashedPassword,
      fullName,
    },
  });

  const existingAdmin = await prisma.systemAdmin.findFirst({
    where: { userId: user.id },
  });

  if (!existingAdmin) {
    await prisma.systemAdmin.create({
      data: {
        userId: user.id,
        level: "SUPER_ADMIN",
      },
    });
  }

  console.log(`Super admin ready for phone: ${phone} (userId: ${user.id})`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to set super admin password:", err);
  process.exit(1);
});