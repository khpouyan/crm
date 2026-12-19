// scripts/reset-user-password.ts
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

function loadEnvIfNeeded() {
  if (process.env.DATABASE_URL) return;
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function normalizePersianDigits(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function normalizePhone(raw: string): string {
  const digits = normalizePersianDigits(String(raw || "")).replace(/\D/g, "");
  if (digits.startsWith("0098") && digits.length >= 14) {
    return "0" + digits.slice(4, 14);
  }
  if (digits.startsWith("98") && digits.length >= 12) {
    return "0" + digits.slice(2, 12);
  }
  if (digits.startsWith("9") && digits.length === 10) {
    return "0" + digits;
  }
  return digits;
}

loadEnvIfNeeded();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("خطا: متغیر DATABASE_URL در فایل .env یافت نشد.");
  process.exit(1);
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error(
      'نحوه استفاده:\n  pnpm tsx scripts/reset-user-password.ts "09123456789" "NewPass123!"\nیا:\n  pnpm tsx scripts/reset-user-password.ts --id "USER_ID" "NewPass123!"'
    );
    process.exit(1);
  }

  let userId: string | undefined;
  let phone: string | undefined;
  let newPassword: string;

  if (args[0] === "--id") {
    if (args.length < 3) {
      console.error("شناسه کاربر و پسورد جدید را وارد کنید.");
      process.exit(1);
    }
    userId = args[1].trim();
    newPassword = args[2];
  } else {
    phone = normalizePhone(args[0]);
    newPassword = args[1];
  }

  if (!newPassword || newPassword.trim().length < 4) {
    console.error("پسورد جدید نباید خالی یا کمتر از ۴ کاراکتر باشد.");
    process.exit(1);
  }

  const user = userId
    ? await prisma.user.findUnique({ where: { id: userId } })
    : await prisma.user.findUnique({ where: { phone: phone! } });

  if (!user) {
    console.error(`کاربری با مشخصات (${userId || phone}) پیدا نشد.`);
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashedPassword },
  });

  console.log(
    `پسورد کاربر «${user.fullName || user.phone}» (${user.id}) با موفقیت هش و ذخیره شد.`
  );
}

main()
  .catch((err) => {
    console.error("خطا در اجرای اسکریپت:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  //usage//
  // pnpm tsx scripts/reset-user-password.ts "09123456789" 'Test1234!'