import bodyParser from "@koa/bodyparser";
import cors from "@koa/cors";
import Koa from "koa";
import helmet from "koa-helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { methodNotAllowed } from "./middlewares/method-not-allowed.js";
import { notFound } from "./middlewares/not-found.js";
import { requestId } from "./middlewares/request-id.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { createRouter } from "./routes/index.js";

export function createApp(): Koa {
  const app = new Koa();
  const router = createRouter();

  app.proxy = env.TRUST_PROXY;

  app.use(requestId());
  app.use(errorHandler());
  app.use(requestLogger());
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );
  app.use(
    bodyParser({
      enableTypes: ["json", "form"],
      jsonLimit: "1mb",
    }),
  );

  app.use(methodNotAllowed());
  app.use(router.routes());
  app.use(router.allowedMethods());
  app.use(notFound());

  return app;
}
