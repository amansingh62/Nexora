import { Router } from "express";

import {
  getMarketTradingPairs,
  getMarketTickers,
  getMarketTickerBySymbol,
  getMarketPrice,
  getMarketCandles,
} from "./marketController";

const router = Router();

router.get("/trading-pairs", getMarketTradingPairs);
router.get("/tickers", getMarketTickers);
router.get("/ticker/:symbol", getMarketTickerBySymbol);
router.get("/price/:symbol", getMarketPrice);
router.get("/candles/:symbol", getMarketCandles);

export default router;
