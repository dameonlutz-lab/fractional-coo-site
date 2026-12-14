import { candles, type Ctx } from "../../src/server/trading/handlers";

// GET /api/candles?symbol=AAPL&interval=1D&provider=polygon&limit=300[&from=&to=]
export const onRequest = (ctx: Ctx) => candles(ctx);
