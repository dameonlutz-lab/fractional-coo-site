import { HttpError, upstream } from "../http";
import type { DataProvider } from "../plugin";

/** Finnhub free tier: real-time US quotes. (Its candle endpoint is premium-only, so it's quote-only here.) */
export const finnhubProvider: DataProvider = {
  id: "finnhub",
  name: "Finnhub",
  capabilities: ["quote", "stocks"],
  requires: ["FINNHUB_API_KEY"],
  note: "Quotes only on the free tier. Pair it with another provider for charts.",

  async getQuote(symbol, env) {
    const r = await upstream<{ c: number; d: number; dp: number; h: number; l: number; o: number; pc: number; t: number }>(
      `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${env.FINNHUB_API_KEY}`,
      {},
      "Finnhub",
    );
    if (!r.c && !r.t) throw new HttpError(404, `Finnhub has no quote for ${symbol}`);
    return {
      symbol,
      price: r.c,
      change: r.d,
      changePercent: r.dp,
      open: r.o,
      high: r.h,
      low: r.l,
      prevClose: r.pc,
      time: r.t,
      provider: "finnhub",
    };
  },
};
