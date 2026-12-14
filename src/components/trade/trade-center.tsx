"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  cancelOrder,
  fetchAccount,
  fetchCandles,
  fetchProviders,
  fetchQuote,
  submitOrder,
  type ProvidersResponse,
} from "@/lib/trading/client";
import {
  INTERVALS,
  type Account,
  type Candle,
  type Interval,
  type Order,
  type OrderSide,
  type OrderType,
  type Position,
  type Quote,
} from "@/lib/trading/types";
import { NativeChart, type Overlays } from "./native-chart";
import { TradingViewChart, TradingViewTickerTape } from "./tradingview-widgets";

/** Edit these to change the quick-pick buttons and the ticker tape. */
const WATCHLIST = ["SPY", "QQQ", "AAPL", "NVDA", "MSFT", "TSLA", "BTC-USD", "ETH-USD"];
const TOKEN_KEY = "trade-center-admin-token";

type Engine = "tradingview" | "native";

const fmt = (n: number | undefined, d = 2) =>
  n === undefined || Number.isNaN(n) ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

function Panel({ title, children, className, action }: { title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("rounded-xl bg-card ring-1 ring-foreground/10", className)}>
      <header className="flex items-center justify-between border-b border-border/70 px-4 py-3">
        <h2 className="font-sans text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            value === o.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const inputCls =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30";

export function TradeCenter() {
  const [symbol, setSymbol] = useState("SPY");
  const [draft, setDraft] = useState("SPY");
  const [interval, setInterval] = useState<Interval>("1D");
  const [engine, setEngine] = useState<Engine>("tradingview");
  const [overlays, setOverlays] = useState<Overlays>({ volume: true, sma20: true, sma50: false });

  const [meta, setMeta] = useState<(ProvidersResponse & { offline?: boolean }) | null>(null);
  const [provider, setProvider] = useState("demo");
  const [broker, setBroker] = useState("simulated");

  const [candles, setCandles] = useState<Candle[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const requestKey = `${symbol}|${interval}|${provider}|${engine}`;
  const [loadedKey, setLoadedKey] = useState("");
  const loading = loadedKey !== requestKey;

  const [token, setToken] = useState("");
  const [acct, setAcct] = useState<{ account: Account; positions: Position[]; orders: Order[] } | null>(null);
  const [acctError, setAcctError] = useState<string | null>(null);

  // Provider discovery
  useEffect(() => {
    fetchProviders()
      .then((m) => {
        setMeta(m);
        setProvider(m.defaults.data);
        setBroker(m.defaults.broker);
      })
      .catch((e) => setDataError(String(e.message ?? e)))
      .finally(() => setToken(sessionStorage.getItem(TOKEN_KEY) ?? ""));
  }, []);

  const dataProviders = useMemo(() => meta?.providers.filter((p) => p.kind === "data") ?? [], [meta]);
  const brokers = useMemo(() => meta?.providers.filter((p) => p.kind === "broker") ?? [], [meta]);
  const activeProvider = dataProviders.find((p) => p.id === provider);

  // Candles (native engine only) + quote (always)
  useEffect(() => {
    let cancelled = false;
    const canCandles = activeProvider?.capabilities.includes("candles") ?? true;
    const canQuote = activeProvider?.capabilities.includes("quote") ?? true;
    Promise.allSettled([
      engine === "native" && canCandles ? fetchCandles(symbol, interval, provider) : Promise.resolve(null),
      canQuote ? fetchQuote(symbol, provider) : Promise.resolve(null),
    ]).then(([c, q]) => {
      if (cancelled) return;
      setLoadedKey(requestKey);
      if (c.status === "fulfilled" && c.value) setCandles(c.value);
      if (q.status === "fulfilled") setQuote(q.value);
      const err = [c, q].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (err) setDataError(String(err.reason?.message ?? err.reason));
      else if (engine === "native" && !canCandles) setDataError(`${activeProvider?.name} has no chart data. Pick another feed.`);
      else setDataError(null);
    });
    return () => {
      cancelled = true;
    };
  }, [symbol, interval, provider, engine, activeProvider, requestKey]);

  const loadAccount = useCallback(async () => {
    if (!token) return;
    try {
      setAcct(await fetchAccount(token, broker));
      setAcctError(null);
    } catch (e) {
      setAcct(null);
      setAcctError(e instanceof Error ? e.message : String(e));
    }
  }, [token, broker]);

  // Auto-load the account when the token or broker changes.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchAccount(token, broker).then(
      (d) => {
        if (cancelled) return;
        setAcct(d);
        setAcctError(null);
      },
      (e) => {
        if (cancelled) return;
        setAcct(null);
        setAcctError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, broker]);

  const go = (s: string) => {
    const clean = s.trim().toUpperCase();
    if (!clean) return;
    setSymbol(clean);
    setDraft(clean);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <TradingViewTickerTape symbols={WATCHLIST} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10 lg:flex-row lg:items-center lg:justify-between">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go(draft);
          }}
        >
          <label className="sr-only" htmlFor="symbol">Symbol</label>
          <input
            id="symbol"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="AAPL, BTC-USD, NASDAQ:NVDA"
            className={cn(inputCls, "w-48 font-medium uppercase")}
            autoComplete="off"
            spellCheck={false}
          />
          <Button type="submit" size="lg">Load</Button>
          <div className="flex flex-wrap gap-1">
            {WATCHLIST.map((s) => (
              <Button key={s} type="button" size="sm" variant={s === symbol ? "secondary" : "ghost"} onClick={() => go(s)}>
                {s}
              </Button>
            ))}
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Interval" value={interval} onChange={setInterval} options={INTERVALS.map((i) => ({ value: i, label: i }))} />
          <Segmented
            label="Chart engine"
            value={engine}
            onChange={setEngine}
            options={[
              { value: "tradingview", label: "TradingView" },
              { value: "native", label: "Your data feed" },
            ]}
          />
        </div>
      </div>

      {meta?.offline && (
        <p className="rounded-lg bg-accent/15 px-4 py-2.5 text-sm text-foreground">
          Backend not running here, so data comes from the in-browser demo feed. It goes live once deployed to Cloudflare Pages
          (or run <code className="font-mono text-xs">npm run preview:full</code>).
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        {/* Chart */}
        <section className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
            <div className="flex items-baseline gap-3">
              <span className="font-serif text-xl font-medium">{symbol}</span>
              {quote && (
                <>
                  <span className="text-lg tabular-nums">{fmt(quote.price)}</span>
                  {quote.change !== undefined && (
                    <span className={cn("text-sm tabular-nums", quote.change >= 0 ? "text-[#2f855a]" : "text-destructive")}>
                      {quote.change >= 0 ? "+" : ""}
                      {fmt(quote.change)} ({fmt(quote.changePercent)}%)
                    </span>
                  )}
                </>
              )}
            </div>
            {engine === "native" ? (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Feed</span>
                  <select value={provider} onChange={(e) => setProvider(e.target.value)} className={cn(inputCls, "h-7 w-auto py-0 text-xs")}>
                    {dataProviders.map((p) => (
                      <option key={p.id} value={p.id} disabled={!p.configured}>
                        {p.name}
                        {p.configured ? "" : " (not set up)"}
                      </option>
                    ))}
                  </select>
                </label>
                {(["volume", "sma20", "sma50"] as const).map((k) => (
                  <label key={k} className="flex items-center gap-1 text-muted-foreground">
                    <input type="checkbox" checked={overlays[k]} onChange={(e) => setOverlays({ ...overlays, [k]: e.target.checked })} />
                    {k === "volume" ? "Volume" : k.toUpperCase().replace("SMA", "SMA ")}
                  </label>
                ))}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">Chart data by TradingView</span>
            )}
          </header>
          <div className="relative h-[460px] md:h-[600px]">
            {engine === "tradingview" ? (
              <TradingViewChart symbol={symbol} interval={interval} />
            ) : (
              <NativeChart candles={candles} overlays={overlays} />
            )}
            {loading && engine === "native" && (
              <div className="absolute right-3 top-3 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">Loading…</div>
            )}
          </div>
          {dataError && <p className="border-t border-border/70 px-4 py-2 text-sm text-destructive">{dataError}</p>}
        </section>

        {/* Right rail */}
        <div className="flex flex-col gap-5">
          <Panel title={`Quote · ${quote?.provider ?? provider}`}>
            {quote ? (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {(
                  [
                    ["Last", quote.price],
                    ["Open", quote.open],
                    ["High", quote.high],
                    ["Low", quote.low],
                    ["Prev close", quote.prevClose],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="tabular-nums">{fmt(v)}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Volume</dt>
                  <dd className="tabular-nums">{quote.volume ? quote.volume.toLocaleString("en-US") : "—"}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">No quote.</p>
            )}
          </Panel>

          <OrderTicket
            symbol={symbol}
            lastPrice={quote?.price}
            token={token}
            broker={broker}
            brokers={brokers}
            onBroker={setBroker}
            tradingEnabled={meta?.tradingEnabled ?? false}
            offline={meta?.offline ?? false}
            onPlaced={loadAccount}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="Account & positions"
          action={
            <Button size="xs" variant="ghost" onClick={loadAccount} disabled={!token}>
              Refresh
            </Button>
          }
        >
          <TokenField
            key={token}
            token={token}
            onChange={(t) => {
              setToken(t);
              if (t) sessionStorage.setItem(TOKEN_KEY, t);
              else sessionStorage.removeItem(TOKEN_KEY);
            }}
          />
          {acctError && <p className="mt-3 text-sm text-destructive">{acctError}</p>}
          {acct && <AccountView data={acct} onCancel={async (id) => {
            try {
              await cancelOrder(token, broker, id);
              await loadAccount();
            } catch (e) {
              setAcctError(e instanceof Error ? e.message : String(e));
            }
          }} />}
        </Panel>

        <Integrations meta={meta} />
      </div>
    </div>
  );
}

function TokenField({ token, onChange }: { token: string; onChange: (t: string) => void }) {
  const [draft, setDraft] = useState(token);
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onChange(draft.trim());
      }}
    >
      <input
        type="password"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Admin token (ADMIN_TOKEN)"
        className={inputCls}
        autoComplete="off"
      />
      <Button type="submit" size="lg" variant="outline">
        {token ? "Update" : "Unlock"}
      </Button>
      {token && (
        <Button type="button" size="lg" variant="ghost" onClick={() => onChange("")}>
          Lock
        </Button>
      )}
    </form>
  );
}

function AccountView({ data, onCancel }: { data: { account: Account; positions: Position[]; orders: Order[] }; onCancel: (id: string) => void }) {
  const { account, positions, orders } = data;
  return (
    <div className="mt-4 flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <span className={cn("rounded px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider", account.mode === "live" ? "bg-destructive text-white" : "bg-muted text-muted-foreground")}>
          {account.broker === account.mode ? account.mode : `${account.broker} · ${account.mode}`}
        </span>
        <span>Equity <b className="tabular-nums">{fmt(account.equity)}</b></span>
        <span>Cash <b className="tabular-nums">{fmt(account.cash)}</b></span>
        <span>Buying power <b className="tabular-nums">{fmt(account.buyingPower)}</b></span>
      </div>
      <Table
        empty="No open positions."
        head={["Symbol", "Qty", "Avg", "Last", "P/L"]}
        rows={positions.map((p) => [
          p.symbol,
          fmt(p.qty, 4),
          fmt(p.avgEntryPrice),
          fmt(p.currentPrice),
          <span key="pl" className={(p.unrealizedPl ?? 0) >= 0 ? "text-[#2f855a]" : "text-destructive"}>{fmt(p.unrealizedPl)}</span>,
        ])}
      />
      <Table
        empty="No recent orders."
        head={["Time", "Symbol", "Side", "Qty", "Type", "Status", ""]}
        rows={orders.slice(0, 15).map((o) => [
          new Date(o.submittedAt).toLocaleString(),
          o.symbol,
          o.side,
          fmt(o.qty, 4),
          o.type,
          o.status,
          ["new", "accepted", "pending_new", "partially_filled"].includes(o.status) ? (
            <Button key="x" size="xs" variant="ghost" onClick={() => onCancel(o.id)}>Cancel</Button>
          ) : null,
        ])}
      />
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="pb-1.5 pr-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border/60">
              {r.map((c, j) => <td key={j} className="py-1.5 pr-3">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderTicket(props: {
  symbol: string;
  lastPrice?: number;
  token: string;
  broker: string;
  brokers: { id: string; name: string; configured: boolean }[];
  onBroker: (b: string) => void;
  tradingEnabled: boolean;
  offline: boolean;
  onPlaced: () => void;
}) {
  const { symbol, lastPrice, token, broker, brokers, onBroker, tradingEnabled, offline, onPlaced } = props;
  const [side, setSide] = useState<OrderSide>("buy");
  const [type, setType] = useState<OrderType>("market");
  const [qty, setQty] = useState("1");
  const [limit, setLimit] = useState("");
  const [stop, setStop] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const needsLimit = type === "limit" || type === "stop_limit";
  const needsStop = type === "stop" || type === "stop_limit";
  const locked = !token || !tradingEnabled || offline;
  const lockReason = offline
    ? "Order routing needs the deployed backend."
    : !tradingEnabled
      ? "Trading is off on the server (TRADING_ENABLED)."
      : !token
        ? "Unlock with your admin token below."
        : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(qty);
    const est = lastPrice ? ` (≈ $${fmt(n * lastPrice)})` : "";
    if (!window.confirm(`${side.toUpperCase()} ${n} ${symbol} · ${type}${est} via ${broker}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const o = await submitOrder(token, {
        broker,
        symbol,
        side,
        qty: n,
        type,
        limitPrice: needsLimit ? Number(limit) : undefined,
        stopPrice: needsStop ? Number(stop) : undefined,
      });
      setMsg({ ok: true, text: `Order ${o.status}: ${o.side} ${o.qty} ${o.symbol}${o.filledAvgPrice ? ` @ ${fmt(o.filledAvgPrice)}` : ""}` });
      onPlaced();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Order ticket">
      <form onSubmit={submit} className="flex flex-col gap-3 text-sm">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-0.5">
          {(["buy", "sell"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSide(s)}
              className={cn(
                "rounded-md py-1.5 text-sm font-semibold capitalize transition-colors",
                side === s ? (s === "buy" ? "bg-[#2f855a] text-white" : "bg-destructive text-white") : "text-muted-foreground",
              )}
            >
              {s}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Broker</span>
          <select value={broker} onChange={(e) => onBroker(e.target.value)} className={inputCls}>
            {(brokers.length ? brokers : [{ id: "simulated", name: "Simulator", configured: true }]).map((b) => (
              <option key={b.id} value={b.id} disabled={!b.configured}>
                {b.name}
                {b.configured ? "" : " (not set up)"}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Type</span>
            <select value={type} onChange={(e) => setType(e.target.value as OrderType)} className={inputCls}>
              <option value="market">Market</option>
              <option value="limit">Limit</option>
              <option value="stop">Stop</option>
              <option value="stop_limit">Stop limit</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Quantity</span>
            <input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} required />
          </label>
          {needsLimit && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Limit price</span>
              <input type="number" min="0" step="any" value={limit} onChange={(e) => setLimit(e.target.value)} className={inputCls} required />
            </label>
          )}
          {needsStop && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Stop price</span>
              <input type="number" min="0" step="any" value={stop} onChange={(e) => setStop(e.target.value)} className={inputCls} required />
            </label>
          )}
        </div>
        <Button type="submit" size="lg" disabled={locked || busy} className="h-10">
          {busy ? "Sending…" : `${side === "buy" ? "Buy" : "Sell"} ${symbol}`}
        </Button>
        {lockReason && <p className="text-xs text-muted-foreground">{lockReason}</p>}
        {msg && <p className={cn("text-xs", msg.ok ? "text-[#2f855a]" : "text-destructive")}>{msg.text}</p>}
      </form>
    </Panel>
  );
}

function Integrations({ meta }: { meta: (ProvidersResponse & { offline?: boolean }) | null }) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const webhookUrl = `${origin}/api/webhooks/tradingview`;
  const alertJson = `{
  "passphrase": "YOUR_TRADINGVIEW_WEBHOOK_SECRET",
  "symbol": "{{ticker}}",
  "action": "{{strategy.order.action}}",
  "qty": "{{strategy.order.contracts}}",
  "type": "market",
  "price": "{{close}}",
  "tag": "{{strategy.order.id}}"
}`;
  return (
    <Panel title="Integrations">
      <ul className="flex flex-col divide-y divide-border/60 text-sm">
        {(meta?.providers ?? []).map((p) => (
          <li key={`${p.kind}-${p.id}`} className="flex items-start justify-between gap-3 py-2">
            <div>
              <p className="font-medium">
                {p.name} <span className="text-xs font-normal text-muted-foreground">· {p.kind}</span>
              </p>
              {p.note && <p className="text-xs text-muted-foreground">{p.note}</p>}
              {!p.configured && p.requires.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Set: <code className="font-mono">{p.requires.join(", ")}</code>
                </p>
              )}
            </div>
            <span
              className={cn(
                "shrink-0 rounded px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider",
                p.configured ? "bg-[#2f855a]/15 text-[#2f855a]" : "bg-muted text-muted-foreground",
              )}
            >
              {p.configured ? "Ready" : "Off"}
            </span>
          </li>
        ))}
        <li className="flex items-start justify-between gap-3 py-2">
          <div className="min-w-0">
            <p className="font-medium">TradingView alerts → webhook</p>
            <p className="text-xs text-muted-foreground">
              In TradingView: Create Alert → Notifications → Webhook URL:
            </p>
            <code className="mt-1 block break-all rounded bg-muted px-2 py-1 font-mono text-xs">{webhookUrl}</code>
            <p className="mt-2 text-xs text-muted-foreground">Message (leave out &quot;action&quot; to forward without trading):</p>
            <pre className="mt-1 overflow-x-auto rounded bg-muted px-2 py-1 font-mono text-[0.7rem] leading-relaxed">{alertJson}</pre>
          </div>
          <span
            className={cn(
              "shrink-0 rounded px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider",
              meta?.webhookConfigured ? "bg-[#2f855a]/15 text-[#2f855a]" : "bg-muted text-muted-foreground",
            )}
          >
            {meta?.webhookConfigured ? "Ready" : "Off"}
          </span>
        </li>
      </ul>
    </Panel>
  );
}
