import type { Candle } from "../../../lib/trading/types";

/** "BTC-USD", "BTC/USD" → crypto. Plain tickers ("AAPL") → stocks. */
export const isCrypto = (symbol: string) => /[-/]/.test(symbol);

export const splitPair = (symbol: string): [string, string] => {
  const [base, quote = "USD"] = symbol.toUpperCase().split(/[-/]/);
  return [base, quote];
};

export const iso = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString();

/** Merge fine bars into coarser ones (e.g. 1h → 4h) aligned to `step` seconds. */
export function resample(candles: Candle[], step: number): Candle[] {
  const out: Candle[] = [];
  for (const c of candles) {
    const bucket = c.time - (c.time % step);
    const last = out[out.length - 1];
    if (last && last.time === bucket) {
      last.high = Math.max(last.high, c.high);
      last.low = Math.min(last.low, c.low);
      last.close = c.close;
      last.volume = (last.volume ?? 0) + (c.volume ?? 0);
    } else {
      out.push({ ...c, time: bucket });
    }
  }
  return out;
}

export const sortDedupe = (candles: Candle[]) => {
  const seen = new Map<number, Candle>();
  for (const c of candles) seen.set(c.time, c);
  return [...seen.values()].sort((a, b) => a.time - b.time);
};
