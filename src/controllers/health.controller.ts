import type { Middleware } from "koa";
import { sendSuccess } from "../utils/response.js";

export const getRoot: Middleware = (ctx) => {
  sendSuccess(ctx, {
    name: "koa-ts-backend",
    version: "0.1.0",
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
    name: "koa-ts-backend",
    version: "0.1.0",
    endpoints: {
      health: "/health",
      users: "/api/v1/users",
    },
  });
};
