import { providers, type Ctx } from "../../src/server/trading/handlers";

// GET /api/providers — which data feeds and brokers are plugged in
export const onRequest = (ctx: Ctx) => providers(ctx);
