import type { Request, Response } from "express";
import { marketProvider } from "../../../providers";
import { db } from "../../prisma/db";
import type { CandleParams } from "../../types/marketTypes";

export const getMarketTradingPairs = async (req: Request, res: Response) => {
  try {
    const tradingPairs = await db.orm.public.TradingPair.where({
      status: "ACTIVE",
    })
      .include("baseAsset")
      .include("quoteAsset")
      .all();

    const formattedPairs = tradingPairs.map((pair) => ({
      id: pair.id,
      symbol: pair.symbol,

      baseAsset: {
        id: pair.baseAsset.id,
        symbol: pair.baseAsset.symbol,
        name: pair.baseAsset.name,
        decimals: pair.baseAsset.decimals,
      },

      quoteAsset: {
        id: pair.quoteAsset.id,
        symbol: pair.quoteAsset.symbol,
        name: pair.quoteAsset.name,
        decimals: pair.quoteAsset.decimals,
      },

      pricePrecision: pair.pricePrecision,
      quantityPrecision: pair.quantityPrecision,
      minQuantity: pair.minQuantity,
      minNotional: pair.minNotional,
      tickSize: pair.tickSize,
      stepSize: pair.stepSize,
    }));

    return res.status(200).json({
      message: "Market trading pairs fetched successfully",
      pairs: formattedPairs,
    });
  } catch (error) {
    console.error("Get market trading pairs error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const getMarketTickers = async (req: Request, res: Response) => {
  try {
    const tradingPairs = await db.orm.public.TradingPair.where({
      status: "ACTIVE",
    }).all();

    if (tradingPairs.length === 0) {
      return res.status(200).json({
        message: "Market tickers fetched successfully",
        tickers: [],
      });
    }

    const allTickers = await marketProvider.getAllTickers();

    const supportedSymbols = new Set(tradingPairs.map((pair) => pair.symbol));

    const formattedTickers = allTickers.filter((ticker) =>
      supportedSymbols.has(ticker.symbol),
    );

    return res.status(200).json({
      message: "Market tickers fetched successfully",
      tickers: formattedTickers,
    });
  } catch (error) {
    console.error("Get market tickers error:", error);

    return res.status(502).json({
      message: "Unable to fetch market data",
    });
  }
};

export const getMarketTickerBySymbol = async (req: Request, res: Response) => {
  try {
    const rawSymbol = req.params.symbol;

    const symbol =
      typeof rawSymbol === "string" ? rawSymbol.trim().toUpperCase() : "";

    if (!symbol || !/^[A-Z0-9]+$/.test(symbol)) {
      return res.status(400).json({
        message: "Invalid trading pair symbol",
      });
    }

    const tradingPairs = await db.orm.public.TradingPair.where({
      symbol,
      status: "ACTIVE",
    }).all();

    if (tradingPairs.length === 0) {
      return res.status(404).json({
        message: "Active trading pair not found",
      });
    }

    const ticker = await marketProvider.getTicker(symbol);

    return res.status(200).json({
      message: "Market ticker fetched successfully",
      ticker,
    });
  } catch (error) {
    console.error("Get market ticker error:", error);

    return res.status(502).json({
      message: "Unable to fetch market data",
    });
  }
};

export const getMarketPrice = async (req: Request, res: Response) => {
  try {
    const rawSymbol = req.params.symbol;

    const symbol =
      typeof rawSymbol === "string" ? rawSymbol.trim().toUpperCase() : "";

    if (!symbol || !/^[A-Z0-9]+$/.test(symbol)) {
      return res.status(400).json({
        message: "Invalid trading pair symbol",
      });
    }

    const tradingPairs = await db.orm.public.TradingPair.where({
      symbol,
      status: "ACTIVE",
    }).all();

    if (tradingPairs.length === 0) {
      return res.status(404).json({
        message: "Active trading pair not found",
      });
    }

    const price = await marketProvider.getPrice(symbol);

    return res.status(200).json({
      message: "Market price fetched successfully",
      price,
    });
  } catch (error) {
    console.error("Get market price error:", error);

    return res.status(502).json({
      message: "Unable to fetch market price",
    });
  }
};

export const getMarketCandles = async (req: Request, res: Response) => {
  try {
    const rawSymbol = req.params.symbol;

    const symbol =
      typeof rawSymbol === "string" ? rawSymbol.trim().toUpperCase() : "";

    if (!symbol || !/^[A-Z0-9]+$/.test(symbol)) {
      return res.status(400).json({
        message: "Invalid trading pair symbol",
      });
    }

    const interval =
      typeof req.query.interval === "string" ? req.query.interval : "1h";

    const rawLimit = req.query.limit;
    const limit = typeof rawLimit === "string" ? Number(rawLimit) : 500;

    const rawStartTime = req.query.startTime;
    const rawEndTime = req.query.endTime;

    const startTime =
      typeof rawStartTime === "string" ? Number(rawStartTime) : undefined;

    const endTime =
      typeof rawEndTime === "string" ? Number(rawEndTime) : undefined;

    const validIntervals = [
      "1m",
      "3m",
      "5m",
      "15m",
      "30m",
      "1h",
      "2h",
      "4h",
      "6h",
      "8h",
      "12h",
      "1d",
      "3d",
      "1w",
      "1M",
    ];

    if (!validIntervals.includes(interval)) {
      return res.status(400).json({
        message: "Invalid candle interval",
      });
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
      return res.status(400).json({
        message: "Limit must be between 1 and 1000",
      });
    }

    if (
      (startTime !== undefined &&
        (!Number.isSafeInteger(startTime) || startTime < 0)) ||
      (endTime !== undefined && (!Number.isSafeInteger(endTime) || endTime < 0))
    ) {
      return res.status(400).json({
        message: "Invalid candle timestamp",
      });
    }

    if (
      startTime !== undefined &&
      endTime !== undefined &&
      startTime > endTime
    ) {
      return res.status(400).json({
        message: "startTime cannot be greater than endTime",
      });
    }

    const tradingPairs = await db.orm.public.TradingPair.where({
      symbol,
      status: "ACTIVE",
    }).all();

    if (tradingPairs.length === 0) {
      return res.status(404).json({
        message: "Active trading pair not found",
      });
    }

    const candleParams: CandleParams = {
      symbol,
      interval,
      limit,
      ...(startTime !== undefined && { startTime }),
      ...(endTime !== undefined && { endTime }),
    };

    const candles = await marketProvider.getCandles(candleParams);

    return res.status(200).json({
      message: "Market candles fetched successfully",
      symbol,
      interval,
      count: candles.length,
      candles,
    });
  } catch (error) {
    console.error("Get market candles error:", error);

    return res.status(502).json({
      message: "Unable to fetch historical market data",
    });
  }
};
