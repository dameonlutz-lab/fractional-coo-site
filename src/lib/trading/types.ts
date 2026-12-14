/**
 * Shared trading types. Used by the browser (src/app/trade) AND the backend
 * (src/server/trading, served by Cloudflare Pages Functions in /functions).
 *
 * Every data provider and broker adapter normalizes into these shapes, so the
 * front end never needs to know which platform is behind it.
 */

export const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1D", "1W"] as const;
export type Interval = (typeof INTERVALS)[number];

export const INTERVAL_SECONDS: Record<Interval, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1D": 86400,
  "1W": 604800,
};

/** One OHLCV bar. `time` is UNIX seconds (UTC) — what lightweight-charts expects. */
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface Quote {
  symbol: string;
  price: number;
  change?: number;
  changePercent?: number;
  open?: number;
  high?: number;
  low?: number;
  prevClose?: number;
  volume?: number;
  /** UNIX seconds */
  time: number;
  provider: string;
}

export type Capability = "quote" | "candles" | "crypto" | "stocks";

export interface ProviderInfo {
  id: string;
  name: string;
  kind: "data" | "broker";
  capabilities: Capability[];
  /** True when the env vars it needs are present. */
  configured: boolean;
  /** Env vars to set in Cloudflare to enable it. */
  requires: string[];
  note?: string;
}

export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop" | "stop_limit";
export type TimeInForce = "day" | "gtc" | "ioc" | "fok";

export interface OrderRequest {
  symbol: string;
  side: OrderSide;
  qty: number;
  type: OrderType;
  timeInForce?: TimeInForce;
  limitPrice?: number;
  stopPrice?: number;
  /** Free-form tag, e.g. the TradingView strategy that fired it. */
  clientTag?: string;
}

export interface Order {
  id: string;
  symbol: string;
  side: OrderSide;
  qty: number;
  type: OrderType;
  status: string;
  limitPrice?: number;
  stopPrice?: number;
  filledAvgPrice?: number;
  submittedAt: string;
  broker: string;
}

export interface Position {
  symbol: string;
  qty: number;
  avgEntryPrice: number;
  currentPrice?: number;
  marketValue?: number;
  unrealizedPl?: number;
}

export interface Account {
  broker: string;
  mode: "paper" | "live" | "simulated";
  currency: string;
  equity: number;
  cash: number;
  buyingPower: number;
  status?: string;
}

/** Envelope for every /api response. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };
