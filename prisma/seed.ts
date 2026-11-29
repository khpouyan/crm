// prisma/seed.ts
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ALL_PERMISSION_KEYS } from "../lib/permissions";

const poolConnectionString = process.env.DATABASE_URL;
if (!poolConnectionString) {
  throw new Error("متغیر محیطی DATABASE_URL تنظیم نشده است.");
}

const adapter = new PrismaPg({ connectionString: poolConnectionString });
const prisma = new PrismaClient({ adapter });

async function seedPlans() {
  const plans = [
    {
      id: "plan-free",
      name: "پلن رایگان",
      description: "پلن پایه آزمایشی",
      durationDays: 30,
      price: 0,
      maxStaff: 2,
      isActive: true,
      sortOrder: 1,
    },
    {
      id: "plan-office",
      name: "پلن مطب",
      description: "مناسب مطب‌ها و مراکز کوچک",
      durationDays: 365,
      price: 15_000_000,
      maxStaff: 5,
      isActive: true,
      sortOrder: 2,
    },
    {
      id: "plan-clinic",
      name: "پلن کلینیک",
      description: "مناسب کلینیک‌های چندبخشی",
      durationDays: 365,
      price: 35_000_000,
      maxStaff: 50,
      isActive: true,
      sortOrder: 3,
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { id: plan.id },
      update: {
        name: plan.name,
        description: plan.description,
        durationDays: plan.durationDays,
        price: plan.price,
        maxStaff: plan.maxStaff,
        isActive: plan.isActive,
        sortOrder: plan.sortOrder,
      },
      create: plan,
    });
  }
}

async function seedSuperAdmin() {
  const fullName = "پویان خیراندیش";
  const phone = "09120085105";
  const nationalId = "0520743563";
  const hashedPassword = await bcrypt.hash("Po2224332", 10);

  const existingByNationalId = await prisma.user.findUnique({
    where: { nationalId },
  });

  const user = await prisma.user.upsert({
    where: { phone },
    update: {
      fullName,
      password: hashedPassword,
      nationalId:
        existingByNationalId && existingByNationalId.phone !== phone
          ? undefined
          : nationalId,
    },
    create: {
      phone,
      fullName,
      password: hashedPassword,
      nationalId: existingByNationalId ? null : nationalId,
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

  return user;
}

async function seedAramaClinic() {
  const clinicId = "arama-clinic";
  const clinicName = "آراما کلینیک";
  const subdomain = "arama-clinic";
  const ownerFullName = "نرگس کوششی";
  const ownerPhone = "09185005195";
  const ownerNationalId = "3920426770";
  const hashedPassword = await bcrypt.hash("@$Nn1373", 10);

  const clinicPlan = await prisma.plan.findUnique({
    where: { id: "plan-clinic" },
  });

  const now = new Date();
  const oneYearLater = new Date(now);
  oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

  const clinic = await prisma.clinic.upsert({
    where: { subdomain },
    update: {
      name: clinicName,
      activePlanId: clinicPlan?.id ?? null,
      planExpiresAt: oneYearLater,
    },
    create: {
      id: clinicId,
      name: clinicName,
      subdomain,
      activePlanId: clinicPlan?.id ?? null,
      planExpiresAt: oneYearLater,
      smsBalance: 500,
    },
  });

  const existingUserByPhone = await prisma.user.findUnique({
    where: { phone: ownerPhone },
  });

  const existingUserByNationalId = await prisma.user.findUnique({
    where: { nationalId: ownerNationalId },
  });

  const ownerUser = existingUserByPhone
    ? await prisma.user.update({
        where: { id: existingUserByPhone.id },
        data: {
          fullName: ownerFullName,
          password: hashedPassword,
          nationalId:
            existingUserByNationalId &&
            existingUserByNationalId.id !== existingUserByPhone.id
              ? existingUserByPhone.nationalId
              : ownerNationalId,
        },
      })
    : await prisma.user.create({
        data: {
          phone: ownerPhone,
          fullName: ownerFullName,
          password: hashedPassword,
          nationalId: existingUserByNationalId ? null : ownerNationalId,
        },
      });

  const existingOwnerRole = await prisma.clinicRole.findFirst({
    where: { clinicId: clinic.id, name: "مدیر کلینیک" },
  });

  const ownerRole = existingOwnerRole
    ? await prisma.clinicRole.update({
        where: { id: existingOwnerRole.id },
        data: {
          permissions: ALL_PERMISSION_KEYS,
        },
      })
    : await prisma.clinicRole.create({
        data: {
          clinicId: clinic.id,
          name: "مدیر کلینیک",
          permissions: ALL_PERMISSION_KEYS,
        },
      });

  await prisma.clinicUser.upsert({
    where: {
      userId_clinicId: {
        userId: ownerUser.id,
        clinicId: clinic.id,
      },
    },
    update: {
      roleId: ownerRole.id,
      jobTitle: "مدیر کلینیک",
      isOwner: true,
      isActive: true,
      canLogin: true,
      deletedAt: null,
      hasAllServicesAccess: true,
      permissions: ALL_PERMISSION_KEYS,
    },
    create: {
      userId: ownerUser.id,
      clinicId: clinic.id,
      roleId: ownerRole.id,
      jobTitle: "مدیر کلینیک",
      isOwner: true,
      isActive: true,
      canLogin: true,
      hasAllServicesAccess: true,
      permissions: ALL_PERMISSION_KEYS,
    },
  });

  await prisma.clinicSmsSetting.upsert({
    where: { clinicId: clinic.id },
    update: {},
    create: {
      clinicId: clinic.id,
    },
  });

  if (clinicPlan) {
    const existingSub = await prisma.clinicSubscription.findFirst({
      where: {
        clinicId: clinic.id,
        planId: clinicPlan.id,
        status: "ACTIVE",
      },
    });

    if (!existingSub) {
      await prisma.clinicSubscription.create({
        data: {
          clinicId: clinic.id,
          planId: clinicPlan.id,
          startDate: now,
          endDate: oneYearLater,
          paidAmount: clinicPlan.price,
          paymentRef: "SEED-INITIAL-CLINIC",
          status: "ACTIVE",
        },
      });
    }
  }
}

async function main() {
  await seedPlans();
  await seedSuperAdmin();
  await seedAramaClinic();
  console.log("Seed با موفقیت انجام شد (سوپر ادمین + آراما کلینیک).");
}

main()
  .catch((err) => {
    console.error("خطا در اجرای Seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
