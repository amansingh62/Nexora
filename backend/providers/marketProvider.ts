
import type {
  MarketTicker,
  MarketPrice,
  MarketCandle,
  CandleParams,
} from "../src/types/marketTypes";

export interface MarketProvider {
  getTicker(symbol: string): Promise<MarketTicker>;

  getAllTickers(): Promise<MarketTicker[]>;

  getPrice(symbol: string): Promise<MarketPrice>;

  getCandles(params: CandleParams): Promise<MarketCandle[]>;
}
