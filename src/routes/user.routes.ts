import Router from "@koa/router";
import { getApiInfo } from "../controllers/health.controller.js";
import { createUser, getUserById, listUsers } from "../controllers/user.controller.js";

export const userRouter = new Router({ prefix: "/api/v1" });

userRouter.get("/", getApiInfo);
userRouter.get("/users", listUsers);
userRouter.get("/users/:id", getUserById);
userRouter.post("/users", createUser);
