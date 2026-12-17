import type { Middleware } from "koa";
import { createUserSchema, userIdSchema } from "../schemas/user.schema.js";
import { userService } from "../services/user.service.js";
import { AppError } from "../utils/app-error.js";
import { sendSuccess } from "../utils/response.js";
import { parse } from "../utils/validate.js";

export const listUsers: Middleware = (ctx) => {
  const items = userService.list();

  sendSuccess(ctx, { items, total: items.length });
};

export const getUserById: Middleware = (ctx) => {
  const { id } = parse(userIdSchema, ctx.params);
  const user = userService.findById(id);

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  sendSuccess(ctx, user);
};

export const createUser: Middleware = (ctx) => {
  const input = parse(createUserSchema, ctx.request.body);
  const user = userService.create(input);

  sendSuccess(ctx, user, 201);
};
