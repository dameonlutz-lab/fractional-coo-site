import { account, type Ctx } from "../../src/server/trading/handlers";

// GET /api/account?broker=alpaca   (Authorization: Bearer ADMIN_TOKEN)
export const onRequest = (ctx: Ctx) => account(ctx);
