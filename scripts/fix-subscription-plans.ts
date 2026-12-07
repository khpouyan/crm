// scripts/fix-subscription-plans.ts
import "dotenv/config";
import { prisma } from "../lib/core/prisma";

async function main() {
  const deleted = await prisma.$executeRawUnsafe(`
    DELETE FROM "ClinicSubscription";
  `);

  console.log(`Deleted ${deleted} test rows from ClinicSubscription.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Error deleting test ClinicSubscription rows:", err);
  process.exit(1);
});
