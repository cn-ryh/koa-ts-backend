import { z } from "zod";
import { AppError } from "./app-error.js";
import { ErrorCode } from "./error-codes.js";

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new AppError(400, ErrorCode.BAD_REQUEST, "请求参数不合法", {
      ...z.flattenError(result.error),
    });
  }

  return result.data;
}
