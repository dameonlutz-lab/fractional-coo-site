import {
  INTERVALS,
  INTERVAL_SECONDS,
  type Interval,
  type OrderRequest,
  type OrderSide,
  type OrderType,
  type TimeInForce,
} from "../../lib/trading/types";
import { csv, isTrue, type TradingEnv } from "./env";
import { cleanSymbol, handle, HttpError, requireAdmin, safeEqual } from "./http";
import { getBroker, getDataProvider, listProviders } from "./registry";

/** Cloudflare Pages Functions context (only the parts we use). */
export interface Ctx {
  request: Request;
  env: TradingEnv;
  waitUntil?: (p: Promise<unknown>) => void;
}

const qs = (req: Request) => new URL(req.url).searchParams;

// ─── Public, read-only ───────────────────────────────────────────────

export const providers = ({ request, env }: Ctx) =>
  handle(request, env, async () => ({
    providers: listProviders(env),
    defaults: {
      data: env.DEFAULT_DATA_PROVIDER || "demo",
      broker: env.DEFAULT_BROKER || "simulated",
    },
    tradingEnabled: isTrue(env.TRADING_ENABLED),
    webhookConfigured: Boolean(env.TRADINGVIEW_WEBHOOK_SECRET),
  }));

export const quote = ({ request, env }: Ctx) =>
  handle(
    request,
    env,
    async () => {
      const q = qs(request);
      const p = getDataProvider(q.get("provider"), env);
      if (!p.getQuote) throw new HttpError(501, `${p.name} does not provide quotes`);
      return p.getQuote(cleanSymbol(q.get("symbol")), env);
    },
    5,
  );

export const candles = ({ request, env }: Ctx) =>
  handle(
    request,
    env,
    async () => {
      const q = qs(request);
      const p = getDataProvider(q.get("provider"), env);
      if (!p.getCandles) throw new HttpError(501, `${p.name} does not provide candles`);
      const interval = (q.get("interval") ?? "1D") as Interval;
      if (!INTERVALS.includes(interval)) throw new HttpError(400, `interval must be one of ${INTERVALS.join(", ")}`);
      const now = Math.floor(Date.now() / 1000);
      const to = Number(q.get("to")) || now;
      const limit = Math.min(Number(q.get("limit")) || 300, 2000);
      const from = Number(q.get("from")) || to - limit * INTERVAL_SECONDS[interval] * (interval === "1D" || interval === "1W" ? 1.5 : 3);
      const rows = await p.getCandles({ symbol: cleanSymbol(q.get("symbol")), interval, from, to }, env);
      return rows.slice(-limit);
    },
    15,
  );

// ─── Private (Authorization: Bearer ADMIN_TOKEN) ─────────────────────

export const account = ({ request, env }: Ctx) =>
  handle(request, env, async () => {
    requireAdmin(request, env);
    const b = getBroker(qs(request).get("broker"), env);
    const [acct, positions, orders] = await Promise.all([b.getAccount(env), b.getPositions(env), b.getOrders(env)]);
    return { account: acct, positions, orders };
  });

export const placeOrder = ({ request, env }: Ctx) =>
  handle(request, env, async () => {
    requireAdmin(request, env);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) throw new HttpError(400, "JSON body required");
    const order = validateOrder(body, env);
    return getBroker(body.broker as string | undefined, env).placeOrder(order, env);
  });

export const cancelOrder = ({ request, env }: Ctx) =>
  handle(request, env, async () => {
    requireAdmin(request, env);
    const q = qs(request);
    const id = q.get("id");
    if (!id) throw new HttpError(400, "id required");
    const b = getBroker(q.get("broker"), env);
    if (!b.cancelOrder) throw new HttpError(501, `${b.name} does not support cancel`);
    await b.cancelOrder(id, env);
    return { cancelled: id };
  });

// ─── TradingView alert webhook ───────────────────────────────────────
//
// TradingView can't send custom headers, so the secret travels in the JSON
// body as "passphrase". Alert message example:
//
// {"passphrase":"<TRADINGVIEW_WEBHOOK_SECRET>","symbol":"{{ticker}}",
//  "action":"{{strategy.order.action}}","qty":"{{strategy.order.contracts}}",
//  "type":"market","price":"{{close}}","tag":"{{strategy.order.id}}"}
//
// Omit "action" for alert-only (forward, no order).

export const tradingviewWebhook = ({ request, env, waitUntil }: Ctx) =>
  handle(request, env, async () => {
    if (request.method !== "POST") throw new HttpError(405, "POST only");
    if (!env.TRADINGVIEW_WEBHOOK_SECRET) throw new HttpError(503, "TRADINGVIEW_WEBHOOK_SECRET is not set");

    const raw = await request.text();
    if (raw.length > 10_000) throw new HttpError(413, "Payload too large");
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new HttpError(400, "Alert message must be JSON");
    }
    if (typeof body.passphrase !== "string" || !safeEqual(body.passphrase, env.TRADINGVIEW_WEBHOOK_SECRET)) {
      throw new HttpError(401, "Bad passphrase");
    }
    const { passphrase: _drop, ...alert } = body;
    void _drop;

    const result: { received: true; forwarded: boolean; order?: unknown; orderSkipped?: string } = {
      received: true,
      forwarded: false,
    };

    if (env.ALERT_FORWARD_URL) {
      const fwd = fetch(env.ALERT_FORWARD_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "tradingview", receivedAt: new Date().toISOString(), alert }),
      }).catch(() => undefined);
      if (waitUntil) waitUntil(fwd);
      else await fwd;
      result.forwarded = true;
    }

    const action = String(alert.action ?? alert.side ?? "").toLowerCase();
    if (!action) {
      result.orderSkipped = "No action in alert (alert-only mode)";
      return result;
    }
    if (!isTrue(env.TRADING_ENABLED)) {
      result.orderSkipped = "TRADING_ENABLED is not true";
      return result;
    }
    const order = validateOrder(
      {
        symbol: alert.symbol ?? alert.ticker,
        side: action,
        qty: alert.qty ?? alert.contracts,
        type: alert.type ?? "market",
        limitPrice: alert.type === "limit" ? (alert.limitPrice ?? alert.price) : undefined,
        stopPrice: alert.stopPrice,
        timeInForce: alert.timeInForce,
        clientTag: alert.tag ? String(alert.tag) : "tv",
      },
      env,
    );
    result.order = await getBroker(alert.broker as string | undefined, env).placeOrder(order, env);
    return result;
  });

// ─── Validation & guardrails ─────────────────────────────────────────

const SIDES: OrderSide[] = ["buy", "sell"];
const TYPES: OrderType[] = ["market", "limit", "stop", "stop_limit"];
const TIFS: TimeInForce[] = ["day", "gtc", "ioc", "fok"];

function optNum(v: unknown, name: string): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new HttpError(400, `${name} must be a positive number`);
  return n;
}

export function validateOrder(b: Record<string, unknown>, env: TradingEnv): OrderRequest {
  if (!isTrue(env.TRADING_ENABLED)) throw new HttpError(403, "Trading is disabled (set TRADING_ENABLED=true)");

  // Strip TradingView exchange prefixes: "NASDAQ:AAPL" → "AAPL"
  const symbol = cleanSymbol(String(b.symbol ?? "").split(":").pop());
  const allow = csv(env.ALLOWED_SYMBOLS).map((s) => s.toUpperCase());
  if (allow.length && !allow.includes(symbol)) throw new HttpError(403, `${symbol} is not in ALLOWED_SYMBOLS`);

  const side = String(b.side ?? "").toLowerCase() as OrderSide;
  if (!SIDES.includes(side)) throw new HttpError(400, "side must be buy or sell");

  const type = String(b.type ?? "market").toLowerCase() as OrderType;
  if (!TYPES.includes(type)) throw new HttpError(400, `type must be one of ${TYPES.join(", ")}`);

  const qty = optNum(b.qty, "qty");
  if (!qty) throw new HttpError(400, "qty required");
  const max = Number(env.MAX_ORDER_QTY) || 100;
  if (qty > max) throw new HttpError(403, `qty ${qty} exceeds MAX_ORDER_QTY (${max})`);

  const limitPrice = optNum(b.limitPrice, "limitPrice");
  const stopPrice = optNum(b.stopPrice, "stopPrice");
  if ((type === "limit" || type === "stop_limit") && !limitPrice) throw new HttpError(400, "limitPrice required");
  if ((type === "stop" || type === "stop_limit") && !stopPrice) throw new HttpError(400, "stopPrice required");

  const tif = b.timeInForce ? (String(b.timeInForce).toLowerCase() as TimeInForce) : undefined;
  if (tif && !TIFS.includes(tif)) throw new HttpError(400, `timeInForce must be one of ${TIFS.join(", ")}`);

  return {
    symbol,
    side,
    qty,
    type,
    limitPrice,
    stopPrice,
    timeInForce: tif,
    clientTag: b.clientTag ? String(b.clientTag).replace(/[^\w-]/g, "").slice(0, 32) : undefined,
  };
}
