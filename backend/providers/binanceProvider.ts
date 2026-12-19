
import type { MarketProvider } from "./marketProvider";

import type {
  MarketTicker,
  MarketPrice,
  MarketCandle,
  CandleParams,
} from "../src/types/marketTypes";

const BINANCE_BASE_URL = "https://data-api.binance.vision";

class BinanceProvider implements MarketProvider {
  private async request<T>(
    endpoint: string,
    params?: Record<string, string | number>
  ): Promise<T> {
    const url = new URL(endpoint, BINANCE_BASE_URL);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.set(key, String(value));
      });
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(
        `Binance API error: ${response.status} ${response.statusText}`
      );
    }

    return response.json() as Promise<T>;
  }

  async getTicker(symbol: string): Promise<MarketTicker> {
    const data = await this.request<{
      symbol: string;
      lastPrice: string;
      priceChange: string;
      priceChangePercent: string;
      highPrice: string;
      lowPrice: string;
      volume: string;
      quoteVolume: string;
      openTime: string;
      closeTime: string;
    }>(
      "/api/v3/ticker/24hr",
      { symbol: symbol.toUpperCase() }
    );

    return {
      symbol: data.symbol,
      lastPrice: data.lastPrice,
      priceChange: data.priceChange,
      priceChangePercent: data.priceChangePercent,
      highPrice: data.highPrice,
      lowPrice: data.lowPrice,
      volume: data.volume,
      quoteVolume: data.quoteVolume,
      openTime: Number(data.openTime),
      closeTime: Number(data.closeTime),
    };
  }

  async getAllTickers(): Promise<MarketTicker[]> {
    const data = await this.request<{
      symbol: string;
      lastPrice: string;
      priceChange: string;
      priceChangePercent: string;
      highPrice: string;
      lowPrice: string;
      volume: string;
      quoteVolume: string;
      openTime: number;
      closeTime: number;
    }[]>("/api/v3/ticker/24hr");

    return data.map((ticker) => ({
      symbol: ticker.symbol,
      lastPrice: ticker.lastPrice,
      priceChange: ticker.priceChange,
      priceChangePercent: ticker.priceChangePercent,
      highPrice: ticker.highPrice,
      lowPrice: ticker.lowPrice,
      volume: ticker.volume,
      quoteVolume: ticker.quoteVolume,
      openTime: Number(ticker.openTime),
      closeTime: Number(ticker.closeTime),
    }));
  }

  async getPrice(symbol: string): Promise<MarketPrice> {
    const data = await this.request<{
      symbol: string;
      price: string;
    }>("/api/v3/ticker/price", {
      symbol: symbol.toUpperCase(),
    });

    return {
      symbol: data.symbol,
      price: data.price,
      timestamp: Date.now(),
    };
  }

  async getCandles(
    params: CandleParams
  ): Promise<MarketCandle[]> {
    const query: Record<string, string | number> = {
      symbol: params.symbol.toUpperCase(),
      interval: params.interval,
      limit: params.limit ?? 500,
    };

    if (params.startTime !== undefined) {
      query.startTime = params.startTime;
    }

    if (params.endTime !== undefined) {
      query.endTime = params.endTime;
    }

    const data = await this.request<unknown[][]>(
      "/api/v3/klines",
      query
    );

    return data.map((candle) => ({
      openTime: Number(candle[0]),
      open: String(candle[1]),
      high: String(candle[2]),
      low: String(candle[3]),
      close: String(candle[4]),
      volume: String(candle[5]),
      closeTime: Number(candle[6]),
      quoteVolume: String(candle[7]),
      trades: Number(candle[8]),
    }));
  }
}

export const binanceProvider = new BinanceProvider();
