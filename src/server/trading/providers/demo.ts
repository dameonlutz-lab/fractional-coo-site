import { demoCandles, demoQuote } from "../../../lib/trading/demo";
import { INTERVAL_SECONDS } from "../../../lib/trading/types";
import type { DataProvider } from "../plugin";

export const demoProvider: DataProvider = {
  id: "demo",
  name: "Demo feed (synthetic)",
  capabilities: ["quote", "candles", "stocks", "crypto"],
  requires: [],
  note: "Generated data, no key needed. Use it to test the UI and integrations.",
  async getQuote(symbol) {
    return demoQuote(symbol);
  },
  async getCandles({ symbol, interval, from, to }) {
    const count = Math.min(2000, Math.max(10, Math.ceil((to - from) / INTERVAL_SECONDS[interval])));
    return demoCandles(symbol, interval, count);
  },
};
