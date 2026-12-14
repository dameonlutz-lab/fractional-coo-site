import type { ProviderInfo } from "../../lib/trading/types";
import type { TradingEnv } from "./env";
import { HttpError } from "./http";
import { isConfigured, type Broker, type DataProvider } from "./plugin";
import { alpacaBroker } from "./brokers/alpaca";
import { simulatedBroker } from "./brokers/simulated";
import { alpacaProvider } from "./providers/alpaca";
import { coinbaseProvider } from "./providers/coinbase";
import { customProvider } from "./providers/custom";
import { demoProvider } from "./providers/demo";
import { finnhubProvider } from "./providers/finnhub";
import { polygonProvider } from "./providers/polygon";

/** ← Register new platforms here. */
export const DATA_PROVIDERS: DataProvider[] = [
  demoProvider,
  coinbaseProvider,
  alpacaProvider,
  polygonProvider,
  finnhubProvider,
  customProvider,
];

/** ← Register new brokers here (e.g. Interactive Brokers, Tradier, OANDA, a crypto exchange). */
export const BROKERS: Broker[] = [simulatedBroker, alpacaBroker];

export function getDataProvider(id: string | null, env: TradingEnv): DataProvider {
  const want = id || env.DEFAULT_DATA_PROVIDER || "demo";
  const p = DATA_PROVIDERS.find((x) => x.id === want);
  if (!p) throw new HttpError(400, `Unknown data provider "${want}"`);
  if (!isConfigured(p, env)) throw new HttpError(503, `${p.name} is not configured (needs ${p.requires.join(", ")})`);
  return p;
}

export function getBroker(id: string | null | undefined, env: TradingEnv): Broker {
  const want = id || env.DEFAULT_BROKER || "simulated";
  const b = BROKERS.find((x) => x.id === want);
  if (!b) throw new HttpError(400, `Unknown broker "${want}"`);
  if (!isConfigured(b, env)) throw new HttpError(503, `${b.name} is not configured (needs ${b.requires.join(", ")})`);
  return b;
}

export function listProviders(env: TradingEnv): ProviderInfo[] {
  return [
    ...DATA_PROVIDERS.map(
      (p): ProviderInfo => ({
        id: p.id,
        name: p.name,
        kind: "data",
        capabilities: p.capabilities,
        configured: isConfigured(p, env),
        requires: p.requires,
        note: p.note,
      }),
    ),
    ...BROKERS.map(
      (b): ProviderInfo => ({
        id: b.id,
        name: b.name,
        kind: "broker",
        capabilities: [],
        configured: isConfigured(b, env),
        requires: b.requires,
        note: b.note,
      }),
    ),
  ];
}
