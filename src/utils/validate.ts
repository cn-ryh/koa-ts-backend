import { z } from "zod";
import { AppError } from "./app-error.js";

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      ...z.flattenError(result.error),
    });
  }

  return result.data;
}
