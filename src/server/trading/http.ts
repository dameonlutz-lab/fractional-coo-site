import type { ApiResult } from "../../lib/trading/types";
import { csv, type TradingEnv } from "./env";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function corsHeaders(request: Request, env: TradingEnv): Record<string, string> {
  const origin = request.headers.get("Origin");
  if (!origin || !csv(env.CORS_ORIGINS).includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    Vary: "Origin",
  };
}

export function json<T>(request: Request, env: TradingEnv, body: ApiResult<T>, status = 200, cacheSeconds = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : "no-store",
      "X-Robots-Tag": "noindex",
      ...corsHeaders(request, env),
    },
  });
}

/** Wrap a handler: uniform JSON envelope, errors never leak stack traces or keys. */
export async function handle<T>(
  request: Request,
  env: TradingEnv,
  fn: () => Promise<T>,
  cacheSeconds = 0,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  }
  try {
    const data = await fn();
    return json(request, env, { ok: true, data }, 200, cacheSeconds);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 502;
    const message = err instanceof Error ? err.message : "Unexpected error";
    return json(request, env, { ok: false, error: message }, status);
  }
}

/** Constant-time string compare so tokens can't be guessed by timing. */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diff === 0;
}

export function requireAdmin(request: Request, env: TradingEnv) {
  if (!env.ADMIN_TOKEN) {
    throw new HttpError(503, "ADMIN_TOKEN is not set on the server; private endpoints are locked.");
  }
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !safeEqual(token, env.ADMIN_TOKEN)) {
    throw new HttpError(401, "Unauthorized");
  }
}

const SYMBOL_RE = /^[A-Za-z0-9.:/_-]{1,24}$/;

export function cleanSymbol(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  if (!SYMBOL_RE.test(s)) throw new HttpError(400, "Invalid or missing symbol");
  return s.toUpperCase();
}

/** fetch() wrapper for upstream platforms: timeout + readable errors. */
export async function upstream<T>(url: string, init: RequestInit = {}, label = "upstream"): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  const text = await res.text();
  if (!res.ok) {
    throw new HttpError(502, `${label} returned ${res.status}: ${text.slice(0, 200)}`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(502, `${label} returned non-JSON response`);
  }
}
