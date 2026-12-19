import { db } from "../db";

const SYSTEM_ACCOUNT_CODES = [
  "SYSTEM:DEPOSIT_CLEARING",
  "SYSTEM:WITHDRAWAL_CLEARING",
  "SYSTEM:FEE_REVENUE",
  "SYSTEM:EXTERNAL_CUSTODY",
  "SYSTEM:TRADING_CLEARING",
] as const;

const seedSystemAccounts = async () => {
  try {
    const assets = await db.orm.public.Asset.all();

    let createdCount = 0;
    let existingCount = 0;

    for (const asset of assets) {
      for (const code of SYSTEM_ACCOUNT_CODES) {
        const existingAccount =
          await db.orm.public.LedgerAccount.where({
            code,
            assetId: asset.id,
          }).first();

        if (existingAccount) {
          existingCount++;
          continue;
        }

        await db.orm.public.LedgerAccount.create({
          code,
          assetId: asset.id,
          type: "SYSTEM",
          userId: null,
        });

        createdCount++;
      }
    }

    console.log("System account seeding completed!");
    console.log(`Assets processed: ${assets.length}`);
    console.log(`Accounts created: ${createdCount}`);
    console.log(`Accounts already existing: ${existingCount}`);
  } catch (error) {
    console.error("System account seeding failed:", error);
    throw error;
  }
};

seedSystemAccounts().catch(() => {
  process.exitCode = 1;
});
