import { db } from "../db.js";

const assets = [
  { name: "Bitcoin", symbol: "BTC", decimals: 8 },
  { name: "Ethereum", symbol: "ETH", decimals: 18 },
  { name: "Tether USD", symbol: "USDT", decimals: 6 },
  { name: "BNB", symbol: "BNB", decimals: 8 },
  { name: "Solana", symbol: "SOL", decimals: 9 },
  { name: "XRP", symbol: "XRP", decimals: 6 },
  { name: "Cardano", symbol: "ADA", decimals: 6 },
  { name: "Dogecoin", symbol: "DOGE", decimals: 8 },
  { name: "Litecoin", symbol: "LTC", decimals: 8 },
  { name: "TRON", symbol: "TRX", decimals: 6 },
  { name: "Polkadot", symbol: "DOT", decimals: 10 },
  { name: "Chainlink", symbol: "LINK", decimals: 18 },
];

async function seedAssets() {
  console.log("Seeding assets...");

  for (const asset of assets) {
    const existing = await db.orm.public.Asset.where({
      symbol: asset.symbol,
    }).first();

    if (existing) {
      await db.orm.public.Asset.where({ id: existing.id }).update({
        name: asset.name,
        decimals: asset.decimals,
      });
    } else {
      await db.orm.public.Asset.create({
        ...asset,
        isActive: true,
        isDepositable: true,
        isWithdrawable: true,
      });
    }

    console.log(`Seeded: ${asset.symbol}`);
  }

  console.log("Asset seeding completed.");
}

seedAssets()
  .catch((error: unknown) => {
    console.error("Asset seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
