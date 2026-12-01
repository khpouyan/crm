// scripts/reset-user-password.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function normalizePhone(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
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

async function main() {
  // استفاده:
  // npx tsx scripts/reset-user-password.ts "09123456789" "NewPassword123!"
  // یا با شناسه کاربر:
  // npx tsx scripts/reset-user-password.ts --id "USER_ID" "NewPassword123!"
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error(
      "نحوه استفاده:\n  npx tsx scripts/reset-user-password.ts <شماره_موبایل> <پسورد_جدید>\nیا:\n  npx tsx scripts/reset-user-password.ts --id <userId> <پسورد_جدید>"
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
    console.error("پسورد جدید نباید خالی یا خیلی کوتاه باشد.");
    process.exit(1);
  }

  const user = userId
    ? await prisma.user.findUnique({ where: { id: userId } })
    : await prisma.user.findUnique({ where: { phone: phone! } });

  if (!user) {
    console.error("کاربری با این مشخصات پیدا نشد.");
    process.exit(1);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { password: newPassword },
  });

  console.log(
    `پسورد کاربر «${user.fullName || user.phone}» (${user.id}) با موفقیت تغییر کرد.`
  );
}

main()
  .catch((err) => {
    console.error("خطا در اجرای اسکریپت:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });