import { cancelOrder, placeOrder, type Ctx } from "../../src/server/trading/handlers";

// POST   /api/orders            body: { symbol, side, qty, type, limitPrice?, stopPrice?, timeInForce?, broker? }
// DELETE /api/orders?id=…&broker=…
// Both require Authorization: Bearer ADMIN_TOKEN; POST also requires TRADING_ENABLED=true.
export const onRequestPost = (ctx: Ctx) => placeOrder(ctx);
export const onRequestDelete = (ctx: Ctx) => cancelOrder(ctx);
export const onRequestOptions = (ctx: Ctx) => placeOrder(ctx); // CORS preflight
