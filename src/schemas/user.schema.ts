import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().trim().min(1).max(50),
  email: z
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const userIdSchema = z.object({
  id: z.uuid(),
});
