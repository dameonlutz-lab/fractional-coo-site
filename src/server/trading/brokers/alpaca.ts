import type { Account, Order, OrderRequest, Position } from "../../../lib/trading/types";
import { isTrue, type TradingEnv } from "../env";
import { upstream } from "../http";
import type { Broker } from "../plugin";
import { alpacaHeaders } from "../providers/alpaca";
import { isCrypto, splitPair } from "../providers/util";

/** PAPER by default. Only ALPACA_LIVE="true" touches real money. */
const base = (env: TradingEnv) =>
  isTrue(env.ALPACA_LIVE) ? "https://api.alpaca.markets" : "https://paper-api.alpaca.markets";

type AlpacaOrder = {
  id: string;
  symbol: string;
  qty: string | null;
  side: "buy" | "sell";
  type: Order["type"];
  status: string;
  limit_price: string | null;
  stop_price: string | null;
  filled_avg_price: string | null;
  submitted_at: string;
};

const num = (v: string | null | undefined) => (v == null ? undefined : Number(v));

const toOrder = (o: AlpacaOrder): Order => ({
  id: o.id,
  symbol: o.symbol,
  side: o.side,
  qty: Number(o.qty ?? 0),
  type: o.type,
  status: o.status,
  limitPrice: num(o.limit_price),
  stopPrice: num(o.stop_price),
  filledAvgPrice: num(o.filled_avg_price),
  submittedAt: o.submitted_at,
  broker: "alpaca",
});

export const alpacaBroker: Broker = {
  id: "alpaca",
  name: "Alpaca (paper unless ALPACA_LIVE=true)",
  requires: ["ALPACA_KEY_ID", "ALPACA_SECRET_KEY"],
  note: "Commission-free US stocks, ETFs and crypto. Free paper-trading account.",

  async getAccount(env) {
    const a = await upstream<{ currency: string; equity: string; cash: string; buying_power: string; status: string }>(
      `${base(env)}/v2/account`,
      { headers: alpacaHeaders(env) },
      "Alpaca",
    );
    const acct: Account = {
      broker: "alpaca",
      mode: isTrue(env.ALPACA_LIVE) ? "live" : "paper",
      currency: a.currency,
      equity: Number(a.equity),
      cash: Number(a.cash),
      buyingPower: Number(a.buying_power),
      status: a.status,
    };
    return acct;
  },

  async getPositions(env) {
    const rows = await upstream<
      { symbol: string; qty: string; avg_entry_price: string; current_price: string; market_value: string; unrealized_pl: string }[]
    >(`${base(env)}/v2/positions`, { headers: alpacaHeaders(env) }, "Alpaca");
    return rows.map(
      (p): Position => ({
        symbol: p.symbol,
        qty: Number(p.qty),
        avgEntryPrice: Number(p.avg_entry_price),
        currentPrice: num(p.current_price),
        marketValue: num(p.market_value),
        unrealizedPl: num(p.unrealized_pl),
      }),
    );
  },

  async getOrders(env) {
    const rows = await upstream<AlpacaOrder[]>(
      `${base(env)}/v2/orders?status=all&limit=50&direction=desc`,
      { headers: alpacaHeaders(env) },
      "Alpaca",
    );
    return rows.map(toOrder);
  },

  async placeOrder(o: OrderRequest, env) {
    const body: Record<string, string> = {
      symbol: isCrypto(o.symbol) ? splitPair(o.symbol).join("/") : o.symbol,
      qty: String(o.qty),
      side: o.side,
      type: o.type,
      // Alpaca crypto only accepts gtc/ioc.
      time_in_force: o.timeInForce ?? (isCrypto(o.symbol) ? "gtc" : "day"),
    };
    if (o.limitPrice !== undefined) body.limit_price = String(o.limitPrice);
    if (o.stopPrice !== undefined) body.stop_price = String(o.stopPrice);
    if (o.clientTag) body.client_order_id = `${o.clientTag.slice(0, 32)}-${Date.now()}`;
    const r = await upstream<AlpacaOrder>(
      `${base(env)}/v2/orders`,
      { method: "POST", headers: { ...alpacaHeaders(env), "Content-Type": "application/json" }, body: JSON.stringify(body) },
      "Alpaca",
    );
    return toOrder(r);
  },

  async cancelOrder(id, env) {
    const res = await fetch(`${base(env)}/v2/orders/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: alpacaHeaders(env),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok && res.status !== 204) throw new Error(`Alpaca cancel failed: ${res.status}`);
  },
};
