import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_WEB_PUSH_CATEGORIES } from "../lib/domain/web-push/templates";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is missing in environment.");
  process.exit(1);
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DEFAULT_SYSTEM_TEMPLATES: Array<{
  key: string;
  categoryKey: string;
  title: string;
  body: string;
}> = [
  {
    key: "default_appointment_booked",
    categoryKey: "APPOINTMENT_BOOKED",
    title: "ثبت نوبت جدید",
    body: "{clientName} عزیز، نوبت {serviceTitle} شما در تاریخ {date} ساعت {time} در {clinicName} ثبت شد.",
  },
  {
    key: "default_appointment_edited",
    categoryKey: "APPOINTMENT_EDITED",
    title: "ویرایش / تایید نوبت",
    body: "{clientName} عزیز، زمان نوبت {serviceTitle} شما به {date} ساعت {time} تغییر یافت / تایید شد.",
  },
  {
    key: "default_appointment_canceled",
    categoryKey: "APPOINTMENT_CANCELED",
    title: "لغو نوبت",
    body: "{clientName} عزیز، نوبت {serviceTitle} شما در تاریخ {date} ساعت {time} لغو شد.",
  },
  {
    key: "default_appointment_reminder",
    categoryKey: "APPOINTMENT_REMINDER",
    title: "یادآوری نوبت",
    body: "{clientName} عزیز، یادآوری نوبت {serviceTitle} شما در {clinicName} برای {date} ساعت {time}.",
  },
  {
    key: "default_service_registered",
    categoryKey: "SERVICE_REGISTERED",
    title: "ثبت خدمت جدید",
    body: "{clientName} عزیز، خدمت {serviceTitle} به مبلغ {amount} تومان در پرونده شما ثبت شد.",
  },
  {
    key: "default_payment",
    categoryKey: "PAYMENT",
    title: "ثبت پرداخت",
    body: "{clientName} عزیز، پرداخت به مبلغ {amount} تومان در {clinicName} با موفقیت ثبت شد.",
  },
  {
    key: "default_file_registered",
    categoryKey: "FILE_REGISTERED",
    title: "خوش آمدید",
    body: "{clientName} عزیز، پرونده شما در {clinicName} ایجاد شد.",
  },
  {
    key: "default_discount_code",
    categoryKey: "DISCOUNT_CODE",
    title: "کد تخفیف اختصاصی",
    body: "{clientName} عزیز، {discountTitle} ({discountValue}) با کد {discountCode} برای شما فعال شد.",
  },
  {
    key: "default_wallet_increased",
    categoryKey: "WALLET_INCREASED",
    title: "افزایش موجودی کیف پول",
    body: "{clientName} عزیز، کیف پول شما به مبلغ {amount} تومان شارژ شد. موجودی فعلی: {balance} تومان.",
  },
  {
    key: "default_wallet_decreased",
    categoryKey: "WALLET_DECREASED",
    title: "کسر از کیف پول",
    body: "{clientName} عزیز، مبلغ {amount} تومان از کیف پول شما کسر شد. موجودی باقی‌مانده: {balance} تومان.",
  },
  {
    key: "default_birthday",
    categoryKey: "BIRTHDAY",
    title: "تولدت مبارک 🎉",
    body: "{clientName} عزیز، تولدتان را صمیمانه تبریک می‌گوییم! آرزوی سلامتی و زیبایی از طرف {clinicName}.",
  },
  {
    key: "default_survey",
    categoryKey: "SURVEY",
    title: "نظرسنجی پس از ویزیت",
    body: "{clientName} عزیز، از اینکه {serviceTitle} را در {clinicName} انتخاب کردید سپاسگزاریم. لطفاً نظر خود را ثبت کنید.",
  },
  {
    key: "default_care_message",
    categoryKey: "CARE_MESSAGE",
    title: "توصیه مراقبتی",
    body: "{clientName} عزیز، لطفاً توصیه‌های مراقبتی مربوط به {serviceTitle} را رعایت فرمایید.",
  },
  {
    key: "default_bulk_message",
    categoryKey: "BULK_MESSAGE",
    title: "اطلاعیه کلینیک",
    body: "{clientName} عزیز، اطلاعیه جدیدی از طرف {clinicName} برای شما ارسال شده است.",
  },
];

async function main() {
  console.log("Seeding Web Push categories...");
  for (const cat of DEFAULT_WEB_PUSH_CATEGORIES) {
    await prisma.webPushCategory.upsert({
      where: { key: cat.key },
      update: {
        title: cat.title,
        description: cat.description,
        sortOrder: cat.sortOrder,
        buttons: cat.buttons as unknown as object,
      },
      create: {
        key: cat.key,
        title: cat.title,
        description: cat.description,
        sortOrder: cat.sortOrder,
        buttons: cat.buttons as unknown as object,
      },
    });
  }

  console.log("Seeding default platform Web Push templates...");
  let createdTemplates = 0;
  for (const tpl of DEFAULT_SYSTEM_TEMPLATES) {
    const existing = await prisma.webPushTemplate.findFirst({
      where: {
        OR: [
          { key: tpl.key },
          {
            categoryKey: tpl.categoryKey,
            clinicId: null,
            title: tpl.title,
          },
        ],
      },
      select: { id: true },
    });

    if (!existing) {
      await prisma.webPushTemplate.create({
        data: {
          key: tpl.key,
          categoryKey: tpl.categoryKey,
          clinicId: null,
          title: tpl.title,
          body: tpl.body,
          approvalStatus: "Approved",
          isActive: true,
        },
      });
      createdTemplates += 1;
    }
  }

  console.log(
    `Done! Categories ensured: ${DEFAULT_WEB_PUSH_CATEGORIES.length}, new platform templates created: ${createdTemplates}`
  );
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
