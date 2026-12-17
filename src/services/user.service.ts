import { randomUUID } from "node:crypto";
import type { CreateUserInput } from "../schemas/user.schema.js";
import { AppError } from "../utils/app-error.js";

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

const users = new Map<string, User>();

function seedUsers(): void {
  const initialUsers: Array<Omit<User, "id" | "createdAt">> = [
    { name: "Alice", email: "alice@example.com" },
    { name: "Bob", email: "bob@example.com" },
  ];

  for (const user of initialUsers) {
    const id = randomUUID();
    users.set(id, { id, ...user, createdAt: new Date().toISOString() });
  }
}

seedUsers();

export const userService = {
  list(): User[] {
    return [...users.values()];
  },

  findById(id: string): User | undefined {
    return users.get(id);
  },

  create(input: CreateUserInput): User {
    const emailExists = [...users.values()].some((user) => user.email === input.email);

    if (emailExists) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "A user with this email already exists");
    }

    const user: User = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      createdAt: new Date().toISOString(),
    };

    users.set(user.id, user);

    return user;
  },
};
