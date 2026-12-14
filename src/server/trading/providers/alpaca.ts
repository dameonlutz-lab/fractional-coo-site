import type { Candle, Interval, Quote } from "../../../lib/trading/types";
import type { TradingEnv } from "../env";
import { upstream } from "../http";
import type { DataProvider } from "../plugin";
import { iso, isCrypto, splitPair } from "./util";

const DATA = "https://data.alpaca.markets";

const TIMEFRAME: Record<Interval, string> = {
  "1m": "1Min",
  "5m": "5Min",
  "15m": "15Min",
  "1h": "1Hour",
  "4h": "4Hour",
  "1D": "1Day",
  "1W": "1Week",
};

export const alpacaHeaders = (env: TradingEnv) => ({
  "APCA-API-KEY-ID": env.ALPACA_KEY_ID ?? "",
  "APCA-API-SECRET-KEY": env.ALPACA_SECRET_KEY ?? "",
  Accept: "application/json",
});

type Bar = { t: string; o: number; h: number; l: number; c: number; v: number };
type Snapshot = {
  latestTrade?: { p: number; t: string };
  dailyBar?: Bar;
  prevDailyBar?: Bar;
};

const toCandle = (b: Bar): Candle => ({
  time: Math.floor(Date.parse(b.t) / 1000),
  open: b.o,
  high: b.h,
  low: b.l,
  close: b.c,
  volume: b.v,
});

const pair = (symbol: string) => splitPair(symbol).join("/");

export const alpacaProvider: DataProvider = {
  id: "alpaca",
  name: "Alpaca Market Data",
  capabilities: ["quote", "candles", "stocks", "crypto"],
  requires: ["ALPACA_KEY_ID", "ALPACA_SECRET_KEY"],
  note: "US stocks (IEX feed free, SIP paid) and crypto. Crypto symbols like BTC-USD.",

  async getQuote(symbol, env) {
    let snap: Snapshot | undefined;
    if (isCrypto(symbol)) {
      const p = pair(symbol);
      const r = await upstream<{ snapshots: Record<string, Snapshot> }>(
        `${DATA}/v1beta3/crypto/us/snapshots?symbols=${encodeURIComponent(p)}`,
        { headers: alpacaHeaders(env) },
        "Alpaca",
      );
      snap = r.snapshots?.[p];
    } else {
      const feed = env.ALPACA_DATA_FEED || "iex";
      snap = await upstream<Snapshot>(
        `${DATA}/v2/stocks/${encodeURIComponent(symbol)}/snapshot?feed=${feed}`,
        { headers: alpacaHeaders(env) },
        "Alpaca",
      );
    }
    if (!snap) throw new Error(`Alpaca has no snapshot for ${symbol}`);
    const price = snap.latestTrade?.p ?? snap.dailyBar?.c ?? 0;
    const prevClose = snap.prevDailyBar?.c;
    const change = prevClose ? price - prevClose : undefined;
    const q: Quote = {
      symbol,
      price,
      change,
      changePercent: prevClose && change !== undefined ? (change / prevClose) * 100 : undefined,
      open: snap.dailyBar?.o,
      high: snap.dailyBar?.h,
      low: snap.dailyBar?.l,
      prevClose,
      volume: snap.dailyBar?.v,
      time: snap.latestTrade ? Math.floor(Date.parse(snap.latestTrade.t) / 1000) : Math.floor(Date.now() / 1000),
      provider: "alpaca",
    };
    return q;
  },

  async getCandles({ symbol, interval, from, to }, env) {
    const crypto = isCrypto(symbol);
    const params = new URLSearchParams({
      timeframe: TIMEFRAME[interval],
      start: iso(from),
      end: iso(to),
      limit: "10000",
    });
    let base: string;
    if (crypto) {
      params.set("symbols", pair(symbol));
      base = `${DATA}/v1beta3/crypto/us/bars`;
    } else {
      params.set("feed", env.ALPACA_DATA_FEED || "iex");
      params.set("adjustment", "split");
      base = `${DATA}/v2/stocks/${encodeURIComponent(symbol)}/bars`;
    }

    const out: Candle[] = [];
    // Follow pagination, but cap it so one request can't fan out forever.
    for (let page = 0; page < 5; page++) {
      const r = await upstream<{ bars: Bar[] | Record<string, Bar[]> | null; next_page_token?: string | null }>(
        `${base}?${params}`,
        { headers: alpacaHeaders(env) },
        "Alpaca",
      );
      const bars = Array.isArray(r.bars) ? r.bars : (r.bars?.[pair(symbol)] ?? []);
      out.push(...bars.map(toCandle));
      if (!r.next_page_token) break;
      params.set("page_token", r.next_page_token);
    }
    return out;
  },
};
