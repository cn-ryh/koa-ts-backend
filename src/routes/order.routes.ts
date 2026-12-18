import Router from "@koa/router";
import {
  cancelOrder,
  createOrder,
  getOrderById,
  listOrders,
} from "../controllers/order.controller.js";
import { requireAuth } from "../middlewares/auth.js";

export const orderRouter = new Router();

orderRouter.post("/api/orders", requireAuth(), createOrder);
orderRouter.get("/api/orders", requireAuth(), listOrders);
orderRouter.post("/api/orders/:id/cancel", requireAuth(), cancelOrder);
orderRouter.get("/api/orders/:id", requireAuth(), getOrderById);
