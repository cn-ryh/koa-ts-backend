import Router from "@koa/router";
import { getHealth, getRoot } from "../controllers/health.controller.js";

export const healthRouter = new Router();

healthRouter.get("/", getRoot);
healthRouter.get("/health", getHealth);
