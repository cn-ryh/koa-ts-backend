import Router from "@koa/router";
import { healthRouter } from "./health.routes.js";
import { userRouter } from "./user.routes.js";

export function createRouter(): Router {
  const router = new Router();

  router.use(healthRouter.routes(), healthRouter.allowedMethods());
  router.use(userRouter.routes(), userRouter.allowedMethods());

  return router;
}
