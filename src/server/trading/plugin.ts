import type {
  Account,
  Candle,
  Capability,
  Interval,
  Order,
  OrderRequest,
  Position,
  Quote,
} from "../../lib/trading/types";
import type { TradingEnv } from "./env";

/**
 * ─── HOW TO PLUG IN A NEW PLATFORM ────────────────────────────────────
 * 1. Create a file in ./providers (market data) or ./brokers (execution).
 * 2. Export an object implementing DataProvider or Broker below.
 * 3. Add it to the arrays in ./registry.ts.
 * That's it — the API routes, the Trade Center UI, and the TradingView
 * webhook all pick it up automatically.
 */

export interface CandleQuery {
  symbol: string;
  interval: Interval;
  /** UNIX seconds */
  from: number;
  /** UNIX seconds */
  to: number;
}

export interface DataProvider {
  id: string;
  name: string;
  capabilities: Capability[];
  /** Env vars that must be set for this provider to work. */
  requires: (keyof TradingEnv)[];
  note?: string;
  getQuote?(symbol: string, env: TradingEnv): Promise<Quote>;
  getCandles?(q: CandleQuery, env: TradingEnv): Promise<Candle[]>;
}

export interface Broker {
  id: string;
  name: string;
  requires: (keyof TradingEnv)[];
  note?: string;
  getAccount(env: TradingEnv): Promise<Account>;
  getPositions(env: TradingEnv): Promise<Position[]>;
  getOrders(env: TradingEnv): Promise<Order[]>;
  placeOrder(order: OrderRequest, env: TradingEnv): Promise<Order>;
  cancelOrder?(id: string, env: TradingEnv): Promise<void>;
}

export const isConfigured = (p: { requires: (keyof TradingEnv)[] }, env: TradingEnv) =>
  p.requires.every((k) => Boolean(env[k]));
