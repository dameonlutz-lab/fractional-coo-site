import { tradingviewWebhook, type Ctx } from "../../../src/server/trading/handlers";

// POST /api/webhooks/tradingview — paste this URL into a TradingView alert's "Webhook URL"
export const onRequest = (ctx: Ctx) => tradingviewWebhook(ctx);
