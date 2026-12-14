import type { Candle, Interval } from "../../../lib/trading/types";
import { HttpError, upstream } from "../http";
import type { DataProvider } from "../plugin";
import { isCrypto, splitPair } from "./util";

const BASE = "https://api.polygon.io";

const RANGE: Record<Interval, [number, string]> = {
  "1m": [1, "minute"],
  "5m": [5, "minute"],
  "15m": [15, "minute"],
  "1h": [1, "hour"],
  "4h": [4, "hour"],
  "1D": [1, "day"],
  "1W": [1, "week"],
};

/** Polygon uses X:BTCUSD for crypto. */
const ticker = (symbol: string) => (isCrypto(symbol) ? `X:${splitPair(symbol).join("")}` : symbol);

type Agg = { t: number; o: number; h: number; l: number; c: number; v: number };

export const polygonProvider: DataProvider = {
  id: "polygon",
  name: "Polygon.io",
  capabilities: ["quote", "candles", "stocks", "crypto"],
  requires: ["POLYGON_API_KEY"],
  note: "Stocks, options, forex, crypto. Free tier = previous-day quote + delayed bars.",

  async getQuote(symbol, env) {
    const r = await upstream<{ results?: Agg[] }>(
      `${BASE}/v2/aggs/ticker/${encodeURIComponent(ticker(symbol))}/prev?adjusted=true&apiKey=${env.POLYGON_API_KEY}`,
      {},
      "Polygon",
    );
    const bar = r.results?.[0];
    if (!bar) throw new HttpError(404, `Polygon has no data for ${symbol}`);
    return {
      symbol,
      price: bar.c,
      change: bar.c - bar.o,
      changePercent: ((bar.c - bar.o) / bar.o) * 100,
      open: bar.o,
      high: bar.h,
      low: bar.l,
      volume: bar.v,
      time: Math.floor(bar.t / 1000),
      provider: "polygon",
    };
  },

  async getCandles({ symbol, interval, from, to }, env) {
    const [mult, span] = RANGE[interval];
    const r = await upstream<{ results?: Agg[] }>(
      `${BASE}/v2/aggs/ticker/${encodeURIComponent(ticker(symbol))}/range/${mult}/${span}/${from * 1000}/${to * 1000}` +
        `?adjusted=true&sort=asc&limit=50000&apiKey=${env.POLYGON_API_KEY}`,
      {},
      "Polygon",
    );
    return (r.results ?? []).map(
      (b): Candle => ({ time: Math.floor(b.t / 1000), open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v }),
    );
  },
};
