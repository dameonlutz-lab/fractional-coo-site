import { quote, type Ctx } from "../../src/server/trading/handlers";

// GET /api/quote?symbol=AAPL&provider=alpaca
export const onRequest = (ctx: Ctx) => quote(ctx);
