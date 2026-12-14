import type { Candle, Quote } from "../../../lib/trading/types";
import type { TradingEnv } from "../env";
import { HttpError, upstream } from "../http";
import type { DataProvider } from "../plugin";

/**
 * Bring-your-own feed. Point CUSTOM_CANDLES_URL / CUSTOM_QUOTE_URL at any
 * HTTP endpoint (your own server, a Google Apps Script, n8n, a spreadsheet
 * API, another broker) that returns:
 *
 *   candles: { "candles": [{ "time": 1700000000, "open": 1, "high": 2, "low": 0.5, "close": 1.5, "volume": 100 }] }
 *            (a bare array also works; time may be seconds, ms, or ISO string)
 *   quote:   { "price": 123.45, "change": 1.2, "changePercent": 0.98 }
 *
 * Placeholders: {symbol} {interval} {from} {to}
 */
const fill = (tpl: string, vars: Record<string, string | number>) =>
  tpl.replace(/\{(\w+)\}/g, (_, k: string) => encodeURIComponent(String(vars[k] ?? "")));

const headers = (env: TradingEnv): Record<string, string> =>
  env.CUSTOM_API_TOKEN ? { Authorization: `Bearer ${env.CUSTOM_API_TOKEN}` } : {};

const toSeconds = (t: number | string) => {
  if (typeof t === "string") return Math.floor(Date.parse(t) / 1000);
  return t > 1e12 ? Math.floor(t / 1000) : t;
};

export const customProvider: DataProvider = {
  id: "custom",
  name: "Custom feed (your URL)",
  capabilities: ["quote", "candles", "stocks", "crypto"],
  requires: ["CUSTOM_CANDLES_URL"],
  note: "Plug any platform in by URL template. See src/server/trading/providers/custom.ts.",

  async getQuote(symbol, env) {
    if (!env.CUSTOM_QUOTE_URL) throw new HttpError(501, "CUSTOM_QUOTE_URL is not set");
    const r = await upstream<Partial<Quote>>(fill(env.CUSTOM_QUOTE_URL, { symbol }), { headers: headers(env) }, "Custom feed");
    if (typeof r.price !== "number") throw new HttpError(502, "Custom feed quote missing numeric `price`");
    return { ...r, symbol, price: r.price, time: r.time ?? Math.floor(Date.now() / 1000), provider: "custom" };
  },

  async getCandles({ symbol, interval, from, to }, env) {
    const url = fill(env.CUSTOM_CANDLES_URL!, { symbol, interval, from, to });
    const r = await upstream<{ candles?: Candle[] } | Candle[]>(url, { headers: headers(env) }, "Custom feed");
    const rows = Array.isArray(r) ? r : (r.candles ?? []);
    return rows.map((c) => ({ ...c, time: toSeconds(c.time) }));
  },
};
