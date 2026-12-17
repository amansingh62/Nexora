
import "dotenv/config";
import { db } from "../db.js";

const tradingPairs = [
  {
    baseSymbol: "BTC",
    quoteSymbol: "USDT",
    pricePrecision: 2,
    quantityPrecision: 6,
    minQuantity: "0.00001",
    minNotional: "5",
  },
  {
    baseSymbol: "ETH",
    quoteSymbol: "USDT",
    pricePrecision: 2,
    quantityPrecision: 5,
    minQuantity: "0.0001",
    minNotional: "5",
  },
  {
    baseSymbol: "BNB",
    quoteSymbol: "USDT",
    pricePrecision: 2,
    quantityPrecision: 3,
    minQuantity: "0.001",
    minNotional: "5",
  },
  {
    baseSymbol: "SOL",
    quoteSymbol: "USDT",
    pricePrecision: 2,
    quantityPrecision: 3,
    minQuantity: "0.01",
    minNotional: "5",
  },
  {
    baseSymbol: "XRP",
    quoteSymbol: "USDT",
    pricePrecision: 4,
    quantityPrecision: 1,
    minQuantity: "1",
    minNotional: "5",
  },
  {
    baseSymbol: "DOGE",
    quoteSymbol: "USDT",
    pricePrecision: 5,
    quantityPrecision: 0,
    minQuantity: "1",
    minNotional: "5",
  },
  {
    baseSymbol: "ADA",
    quoteSymbol: "USDT",
    pricePrecision: 4,
    quantityPrecision: 1,
    minQuantity: "1",
    minNotional: "5",
  },
  {
    baseSymbol: "TRX",
    quoteSymbol: "USDT",
    pricePrecision: 5,
    quantityPrecision: 0,
    minQuantity: "1",
    minNotional: "5",
  },
  {
    baseSymbol: "LINK",
    quoteSymbol: "USDT",
    pricePrecision: 2,
    quantityPrecision: 3,
    minQuantity: "0.01",
    minNotional: "5",
  },
  {
    baseSymbol: "ETH",
    quoteSymbol: "BTC",
    pricePrecision: 6,
    quantityPrecision: 5,
    minQuantity: "0.0001",
    minNotional: "0.0001",
  },
];

const seedTradingPairs = async () => {
  await db.transaction(async (tx) => {
    for (const pair of tradingPairs) {
      const baseAsset = await tx.orm.public.Asset
        .where({ symbol: pair.baseSymbol })
        .first();

      const quoteAsset = await tx.orm.public.Asset
        .where({ symbol: pair.quoteSymbol })
        .first();

      if (!baseAsset) {
        throw new Error(
          `Base asset ${pair.baseSymbol} not found. Seed assets first.`
        );
      }

      if (!quoteAsset) {
        throw new Error(
          `Quote asset ${pair.quoteSymbol} not found. Seed assets first.`
        );
      }

      if (!baseAsset.isActive || !quoteAsset.isActive) {
        throw new Error(
          `Cannot create ${pair.baseSymbol}${pair.quoteSymbol}: asset is inactive.`
        );
      }

      const symbol = `${pair.baseSymbol}${pair.quoteSymbol}`;

      const existingPair = await tx.orm.public.TradingPair
        .where({ symbol })
        .first();

      const pairData = {
        baseAssetId: baseAsset.id,
        quoteAssetId: quoteAsset.id,
        pricePrecision: pair.pricePrecision,
        quantityPrecision: pair.quantityPrecision,
        minQuantity: pair.minQuantity,
        minNotional: pair.minNotional,
      };

      if (existingPair) {
        await tx.orm.public.TradingPair
          .where({ id: existingPair.id })
          .update(pairData);

        console.log(`Updated: ${symbol}`);
      } else {
        await tx.orm.public.TradingPair.create({
          symbol,
          ...pairData,
          status: "ACTIVE",
        });

        console.log(`Created: ${symbol}`);
      }
    }
  });

  console.log("\nTrading pairs seeded successfully!");
};

seedTradingPairs()
  .catch((error) => {
    console.error("Trading pair seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
