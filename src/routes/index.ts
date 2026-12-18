import Router from "@koa/router";
import { healthRouter } from "./health.routes.js";
import { authRouter } from "./auth.routes.js";
import { productRouter } from "./product.routes.js";
import { orderRouter } from "./order.routes.js";
import { paymentRouter } from "./payment.routes.js";
import { resetRouter } from "./reset.routes.js";

export function createRouter(): Router {
  const router = new Router();

  router.use(healthRouter.routes(), healthRouter.allowedMethods());
  router.use(resetRouter.routes(), resetRouter.allowedMethods());
  router.use(authRouter.routes(), authRouter.allowedMethods());
  router.use(productRouter.routes(), productRouter.allowedMethods());
  router.use(orderRouter.routes(), orderRouter.allowedMethods());
  router.use(paymentRouter.routes(), paymentRouter.allowedMethods());

  return router;
}
