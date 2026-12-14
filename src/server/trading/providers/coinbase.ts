import { INTERVAL_SECONDS, type Candle, type Interval } from "../../../lib/trading/types";
import { HttpError, upstream } from "../http";
import type { DataProvider } from "../plugin";
import { iso, isCrypto, resample, sortDedupe, splitPair } from "./util";

const BASE = "https://api.exchange.coinbase.com";
const HEADERS = { "User-Agent": "trade-center/1.0", Accept: "application/json" };

/** Coinbase only serves these granularities; others are built by resampling. */
const NATIVE: Record<Interval, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 3600,
  "1D": 86400,
  "1W": 86400,
};

const product = (symbol: string) => {
  if (!isCrypto(symbol)) throw new HttpError(400, "Coinbase needs a crypto pair like BTC-USD");
  return splitPair(symbol).join("-");
};

export const coinbaseProvider: DataProvider = {
  id: "coinbase",
  name: "Coinbase Exchange (public)",
  capabilities: ["quote", "candles", "crypto"],
  requires: [],
  note: "Free, no key. Crypto pairs only, e.g. BTC-USD, ETH-USD.",

  async getQuote(symbol) {
    const id = product(symbol);
    const s = await upstream<{ open: string; high: string; low: string; last: string; volume: string }>(
      `${BASE}/products/${id}/stats`,
      { headers: HEADERS },
      "Coinbase",
    );
    const price = Number(s.last);
    const open = Number(s.open);
    return {
      symbol: id,
      price,
      change: price - open,
      changePercent: ((price - open) / open) * 100,
      open,
      high: Number(s.high),
      low: Number(s.low),
      volume: Number(s.volume),
      time: Math.floor(Date.now() / 1000),
      provider: "coinbase",
    };
  },

  async getCandles({ symbol, interval, from, to }) {
    const id = product(symbol);
    const gran = NATIVE[interval];
    const chunk = 300 * gran; // Coinbase returns ≤300 candles per call
    const out: Candle[] = [];
    // Walk backwards from `to`, max 6 calls.
    for (let end = to, i = 0; end > from && i < 6; end -= chunk, i++) {
      const start = Math.max(from, end - chunk);
      const rows = await upstream<[number, number, number, number, number, number][]>(
        `${BASE}/products/${id}/candles?granularity=${gran}&start=${iso(start)}&end=${iso(end)}`,
        { headers: HEADERS },
        "Coinbase",
      );
      for (const [time, low, high, open, close, volume] of rows) out.push({ time, open, high, low, close, volume });
    }
    const sorted = sortDedupe(out);
    const step = INTERVAL_SECONDS[interval];
    return step === gran ? sorted : resample(sorted, step);
  },
};
