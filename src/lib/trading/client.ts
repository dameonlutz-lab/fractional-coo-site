"use client";

import { demoCandles, demoQuote } from "./demo";
import type { Account, ApiResult, Candle, Interval, Order, OrderRequest, Position, ProviderInfo, Quote } from "./types";

/**
 * Browser-side client for the /api routes (Cloudflare Pages Functions).
 * If the backend isn't reachable — e.g. `npm run dev`, which doesn't run
 * Functions — read-only calls fall back to the demo feed so the page still works.
 */

export const API_BASE = process.env.NEXT_PUBLIC_TRADING_API_BASE ?? "";

export class BackendOffline extends Error {}

async function call<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new BackendOffline("Backend unreachable");
  }
  if (!(res.headers.get("content-type") ?? "").includes("application/json")) {
    throw new BackendOffline("Backend not deployed here");
  }
  const body = (await res.json()) as ApiResult<T>;
  if (!body.ok) throw new Error(body.error);
  return body.data;
}

export interface ProvidersResponse {
  providers: ProviderInfo[];
  defaults: { data: string; broker: string };
  tradingEnabled: boolean;
  webhookConfigured: boolean;
}

export async function fetchProviders(): Promise<ProvidersResponse & { offline?: boolean }> {
  try {
    return await call<ProvidersResponse>("/api/providers");
  } catch (e) {
    if (!(e instanceof BackendOffline)) throw e;
    return {
      offline: true,
      providers: [
        { id: "demo", name: "Demo feed (in-browser)", kind: "data", capabilities: ["quote", "candles"], configured: true, requires: [] },
      ],
      defaults: { data: "demo", broker: "simulated" },
      tradingEnabled: false,
      webhookConfigured: false,
    };
  }
}

export async function fetchCandles(symbol: string, interval: Interval, provider: string): Promise<Candle[]> {
  const q = new URLSearchParams({ symbol, interval, provider, limit: "500" });
  try {
    return await call<Candle[]>(`/api/candles?${q}`);
  } catch (e) {
    if (e instanceof BackendOffline) return demoCandles(symbol, interval, 500);
    throw e;
  }
}

export async function fetchQuote(symbol: string, provider: string): Promise<Quote> {
  const q = new URLSearchParams({ symbol, provider });
  try {
    return await call<Quote>(`/api/quote?${q}`);
  } catch (e) {
    if (e instanceof BackendOffline) return demoQuote(symbol);
    throw e;
  }
}

export const fetchAccount = (token: string, broker: string) =>
  call<{ account: Account; positions: Position[]; orders: Order[] }>(
    `/api/account?broker=${encodeURIComponent(broker)}`,
    {},
    token,
  );

export const submitOrder = (token: string, order: OrderRequest & { broker: string }) =>
  call<Order>("/api/orders", { method: "POST", body: JSON.stringify(order) }, token);

export const cancelOrder = (token: string, broker: string, id: string) =>
  call<{ cancelled: string }>(
    `/api/orders?id=${encodeURIComponent(id)}&broker=${encodeURIComponent(broker)}`,
    { method: "DELETE" },
    token,
  );
