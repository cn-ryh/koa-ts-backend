import Router from "@koa/router";
import { resetData } from "../controllers/reset.controller.js";

export const resetRouter = new Router();

resetRouter.post("/api/_reset", resetData);
