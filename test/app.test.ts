import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();
const api = request(app.callback());

describe("health endpoints", () => {
  it("returns the service health", async () => {
    const response = await api.get("/health").set("x-request-id", "test-request-id");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBe("test-request-id");
    expect(response.body).toMatchObject({
      success: true,
      requestId: "test-request-id",
      data: { status: "ok" },
    });
  });
});

describe("user endpoints", () => {
  it("lists seeded users", async () => {
    const response = await api.get("/api/v1/users");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.total).toBeGreaterThanOrEqual(2);
    expect(response.body.data.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: "Alice" })]),
    );
  });

  it("creates a user", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const response = await api.post("/api/v1/users").send({ name: "  Charlie  ", email });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      data: { name: "Charlie", email },
    });
    expect(response.body.data.id).toBeTypeOf("string");
  });

  it("rejects invalid input", async () => {
    const response = await api.post("/api/v1/users").send({ name: "" });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: "VALIDATION_ERROR" },
    });
    expect(response.body.error.details.fieldErrors).toHaveProperty("name");
    expect(response.body.error.details.fieldErrors).toHaveProperty("email");
  });

  it("returns 404 for an unknown user", async () => {
    const response = await api.get(`/api/v1/users/${randomUUID()}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("USER_NOT_FOUND");
  });

  it("rejects an invalid user id", async () => {
    const response = await api.get("/api/v1/users/not-a-uuid");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("unknown routes", () => {
  it("returns a JSON 404 response", async () => {
    const response = await api.get("/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("returns 405 for an unsupported method on an existing route", async () => {
    const response = await api.put("/health");

    expect(response.status).toBe(405);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: "METHOD_NOT_ALLOWED" },
    });
  });
});
