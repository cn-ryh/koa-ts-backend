import type { Middleware } from "koa";
import { sendSuccess } from "../utils/response.js";

export const getRoot: Middleware = (ctx) => {
  sendSuccess(ctx, {
    name: "campus-market",
    version: "0.1.0",
    description: "校园好物市集后端 API",
    documentation: "/health",
  });
};

export const getHealth: Middleware = (ctx) => {
  sendSuccess(ctx, {
    status: "ok",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

export const getApiInfo: Middleware = (ctx) => {
  sendSuccess(ctx, {
    name: "campus-market",
    version: "0.1.0",
    description: "校园好物市集后端 API",
    endpoints: {
      health: "/health",
      accounts: "/api/accounts",
      buyers: "/api/buyers",
      sellers: "/api/sellers",
      products: "/api/products",
      orders: "/api/orders",
      payments: "/api/payments",
      reset: "/api/_reset",
    },
  });
};
