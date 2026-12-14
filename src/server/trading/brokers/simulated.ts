import { demoQuote } from "../../../lib/trading/demo";
import type { Broker } from "../plugin";

/**
 * Stateless simulator: accepts orders and "fills" them at the demo price.
 * Nothing is stored and no money moves. Use it to wire up and test the
 * TradingView webhook end to end before pointing it at a real broker.
 */
export const simulatedBroker: Broker = {
  id: "simulated",
  name: "Simulator (no money, nothing stored)",
  requires: [],
  note: "Default broker. Safe for testing webhooks and the order ticket.",

  async getAccount() {
    return { broker: "simulated", mode: "simulated", currency: "USD", equity: 100_000, cash: 100_000, buyingPower: 100_000 };
  },
  async getPositions() {
    return [];
  },
  async getOrders() {
    return [];
  },
  async placeOrder(o) {
    const fill = o.type === "market" ? demoQuote(o.symbol).price : o.limitPrice ?? o.stopPrice;
    return {
      id: `sim-${crypto.randomUUID()}`,
      symbol: o.symbol,
      side: o.side,
      qty: o.qty,
      type: o.type,
      status: o.type === "market" ? "filled" : "accepted",
      limitPrice: o.limitPrice,
      stopPrice: o.stopPrice,
      filledAvgPrice: o.type === "market" ? fill : undefined,
      submittedAt: new Date().toISOString(),
      broker: "simulated",
    };
  },
};
