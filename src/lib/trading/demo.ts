import { INTERVAL_SECONDS, type Candle, type Interval, type Quote } from "./types";

/**
 * Deterministic synthetic market data. Needs no API key, so the Trade Center
 * works out of the box (and in `npm run dev`, where there is no backend).
 * Same symbol + interval always produces the same series.
 */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SERIES_LENGTH = 2000;

export function demoCandles(symbol: string, interval: Interval, count = 300): Candle[] {
  // Always walk the full series and slice, so every request length ends at the same price.
  return walk(symbol, interval).slice(-Math.min(count, SERIES_LENGTH));
}

function walk(symbol: string, interval: Interval): Candle[] {
  const step = INTERVAL_SECONDS[interval];
  const sym = symbol.toUpperCase();
  const rand = rng(hash(`${sym}:${interval}`));
  const now = Math.floor(Date.now() / 1000);
  const end = now - (now % step);
  let price = 20 + (hash(sym) % 480);
  // ~2% daily volatility, scaled by sqrt(time) for other intervals.
  const vol = 0.0005 * Math.sqrt(step / 60);
  const out: Candle[] = [];
  for (let i = SERIES_LENGTH - 1; i >= 0; i--) {
    const open = price;
    const drift = (rand() - 0.5) * vol * 2 + vol * 0.02;
    const close = Math.max(0.5, open * (1 + drift));
    const high = Math.max(open, close) * (1 + rand() * vol * 0.6);
    const low = Math.min(open, close) * (1 - rand() * vol * 0.6);
    out.push({
      time: end - i * step,
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume: Math.round(50_000 + rand() * 950_000),
    });
    price = close;
  }
  return out;
}

export function demoQuote(symbol: string): Quote {
  // Same series the 1D chart shows, so quote and chart agree.
  const c = demoCandles(symbol, "1D", 2);
  const [prev, last] = c.slice(-2);
  const change = round(last.close - prev.close);
  return {
    symbol: symbol.toUpperCase(),
    price: last.close,
    change,
    changePercent: round((change / prev.close) * 100),
    open: last.open,
    high: last.high,
    low: last.low,
    prevClose: prev.close,
    volume: last.volume,
    time: Math.floor(Date.now() / 1000),
    provider: "demo",
  };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
