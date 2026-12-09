import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { registerModules } from "../src/modules";
import { createResponse } from "../src/middleware/response";

const app = registerModules(new Elysia());

function signIn(body: unknown) {
  return app.handle(
    new Request("http://localhost/signin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("Sign-in and protected routes", () => {
  it("returns a JWT in the success envelope", async () => {
    const res = await signIn({ email: "dev@example.com", password: "secret" });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.path).toBe("/signin");
    expect(typeof body.data.token).toBe("string");
    expect(body.data.token.split(".")).toHaveLength(3);
    expect(body.data.expiresIn).toBe("1h");
  });

  it("rejects an invalid sign-in body with 422", async () => {
    const res = await signIn({ email: "not-an-email", password: "" });
    const body = await res.json();

    expect(res.status).toBe(422);
    expect(body.success).toBe(false);
  });

  it("returns 401 when the bearer token is missing", async () => {
    const res = await app.handle(new Request("http://localhost/protected"));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({
      ...createResponse("Token is required", "/protected", 401),
      timestamp: body.timestamp,
    });
  });

  it("returns 401 for an invalid bearer token", async () => {
    const res = await app.handle(
      new Request("http://localhost/protected", {
        headers: { Authorization: "Bearer not-a-jwt" },
      }),
    );

    expect(res.status).toBe(401);
    expect((await res.json()).success).toBe(false);
  });

  it("accepts the token issued by /signin", async () => {
    const { data } = await signIn({
      email: "dev@example.com",
      password: "secret",
    }).then((res) => res.json());

    const res = await app.handle(
      new Request("http://localhost/protected", {
        headers: { Authorization: `Bearer ${data.token}` },
      }),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
  });
});
