import Router from "@koa/router";
import {
  createPayment,
  getPayment,
  mockPaymentSuccess,
} from "../controllers/payment.controller.js";
import { requireAuth } from "../middlewares/auth.js";

export const paymentRouter = new Router();

paymentRouter.post("/api/payments", requireAuth(), createPayment);
paymentRouter.post("/api/payments/:paymentId/mock-success", requireAuth(), mockPaymentSuccess);
paymentRouter.get("/api/payments/:paymentId", requireAuth(), getPayment);
