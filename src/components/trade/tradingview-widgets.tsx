"use client";

import { useEffect, useRef } from "react";
import type { Interval } from "@/lib/trading/types";

/**
 * TradingView's free embeddable widgets. They use TradingView's own data, so
 * they work with zero configuration. (For your own data on a TradingView-style
 * chart, use the "Your data feed" engine, built on TradingView's open-source
 * Lightweight Charts.)
 */

const TV_INTERVAL: Record<Interval, string> = {
  "1m": "1",
  "5m": "5",
  "15m": "15",
  "1h": "60",
  "4h": "240",
  "1D": "D",
  "1W": "W",
};

/** "BTC-USD" → "COINBASE:BTCUSD"; "NASDAQ:AAPL" and "AAPL" pass through. */
export function toTradingViewSymbol(symbol: string) {
  if (symbol.includes(":")) return symbol;
  const m = symbol.match(/^([A-Z0-9]+)[-/]([A-Z]+)$/i);
  return m ? `COINBASE:${m[1]}${m[2]}`.toUpperCase() : symbol.toUpperCase();
}

function useTradingViewEmbed(script: string, config: Record<string, unknown>) {
  const ref = useRef<HTMLDivElement>(null);
  const json = JSON.stringify(config);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    host.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>';
    const s = document.createElement("script");
    s.src = `https://s3.tradingview.com/external-embedding/${script}`;
    s.async = true;
    s.type = "text/javascript";
    s.innerHTML = json;
    host.appendChild(s);
    return () => {
      host.innerHTML = "";
    };
  }, [script, json]);
  return ref;
}

export function TradingViewChart({ symbol, interval }: { symbol: string; interval: Interval }) {
  const ref = useTradingViewEmbed("embed-widget-advanced-chart.js", {
    autosize: true,
    symbol: toTradingViewSymbol(symbol),
    interval: TV_INTERVAL[interval],
    timezone: "Etc/UTC",
    theme: "light",
    style: "1",
    locale: "en",
    allow_symbol_change: true,
    hide_side_toolbar: false,
    withdateranges: true,
    details: true,
    calendar: false,
    studies: ["STD;Volume"],
    support_host: "https://www.tradingview.com",
  });
  return <div ref={ref} className="tradingview-widget-container h-full w-full" />;
}

export function TradingViewTickerTape({ symbols }: { symbols: string[] }) {
  const ref = useTradingViewEmbed("embed-widget-ticker-tape.js", {
    symbols: symbols.map((s) => ({ proName: toTradingViewSymbol(s), title: s })),
    showSymbolLogo: true,
    isTransparent: true,
    displayMode: "adaptive",
    colorTheme: "light",
    locale: "en",
  });
  return <div ref={ref} className="tradingview-widget-container min-h-[46px] w-full" />;
}
