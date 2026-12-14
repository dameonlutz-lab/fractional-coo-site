/**
 * Every setting the trading backend reads. Set these in Cloudflare:
 * Workers & Pages → (project) → Settings → Variables and Secrets.
 * Mark keys/tokens as "Secret". Nothing here is ever sent to the browser.
 */
export interface TradingEnv {
  // ── Access control ────────────────────────────────────────────────
  /** Bearer token required for account, positions and order endpoints. */
  ADMIN_TOKEN?: string;
  /** Master kill switch. Orders are refused unless this is exactly "true". */
  TRADING_ENABLED?: string;
  /** Hard cap on quantity per order (default 100). */
  MAX_ORDER_QTY?: string;
  /** Comma-separated symbol allowlist for orders, e.g. "AAPL,SPY,BTCUSD". Empty = any. */
  ALLOWED_SYMBOLS?: string;
  /** Comma-separated origins allowed to call the API cross-site. Same-origin always works. */
  CORS_ORIGINS?: string;

  // ── Defaults ─────────────────────────────────────────────────────
  /** Data provider used when the request doesn't name one (default "demo"). */
  DEFAULT_DATA_PROVIDER?: string;
  /** Broker used for orders and the TradingView webhook (default "simulated"). */
  DEFAULT_BROKER?: string;

  // ── TradingView alerts → webhook ──────────────────────────────────
  /** Passphrase that must appear in the TradingView alert JSON. */
  TRADINGVIEW_WEBHOOK_SECRET?: string;
  /** Optional: also forward every alert to this URL (Zapier, Make, Slack, Discord, n8n…). */
  ALERT_FORWARD_URL?: string;

  // ── Alpaca (stocks + crypto data, paper/live brokerage) ───────────
  ALPACA_KEY_ID?: string;
  ALPACA_SECRET_KEY?: string;
  /** "true" switches the broker to LIVE money. Default is paper. */
  ALPACA_LIVE?: string;
  /** "iex" (free) or "sip" (paid). Default iex. */
  ALPACA_DATA_FEED?: string;

  // ── Polygon.io ────────────────────────────────────────────────────
  POLYGON_API_KEY?: string;

  // ── Finnhub ───────────────────────────────────────────────────────
  FINNHUB_API_KEY?: string;

  // ── Custom / bring-your-own feed ──────────────────────────────────
  /** URL template, e.g. https://my-api.com/candles?symbol={symbol}&interval={interval}&from={from}&to={to} */
  CUSTOM_CANDLES_URL?: string;
  /** URL template, e.g. https://my-api.com/quote?symbol={symbol} */
  CUSTOM_QUOTE_URL?: string;
  /** Optional bearer token sent to the custom feed. */
  CUSTOM_API_TOKEN?: string;
}

export const isTrue = (v?: string) => v?.trim().toLowerCase() === "true";

export const csv = (v?: string) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
