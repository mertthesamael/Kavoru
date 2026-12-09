import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { registerModules } from "../src/modules";
import { createResponse } from "../src/middleware/response";
import { CaddyService } from "../src/modules/caddy/service";

describe("CaddyService.matches", () => {
  const allowed = ["example.com", "*.customers.example.com"];

  it("allows exact hostnames, ignoring case and a trailing dot", () => {
    expect(CaddyService.matches("example.com", allowed)).toBe(true);
    expect(CaddyService.matches("Example.COM.", allowed)).toBe(true);
  });

  it("allows any subdomain for a wildcard entry, but not the apex", () => {
    expect(CaddyService.matches("acme.customers.example.com", allowed)).toBe(true);
    expect(CaddyService.matches("a.b.customers.example.com", allowed)).toBe(true);
    expect(CaddyService.matches("customers.example.com", allowed)).toBe(false);
  });

  it("refuses look-alikes and everything when the list is empty", () => {
    expect(CaddyService.matches("evilexample.com", allowed)).toBe(false);
    expect(CaddyService.matches("example.com.evil.io", allowed)).toBe(false);
    expect(CaddyService.matches("xcustomers.example.com", allowed)).toBe(false);
    expect(CaddyService.matches("example.com", [])).toBe(false);
  });

  it("returns the normalized domain when allowed", () => {
    expect(CaddyService.ask("Example.com", allowed)).toEqual({ domain: "example.com", allowed: true });
  });
});

describe("Caddy Module", () => {
  it("refuses with 403 when the domain is not allowed (empty allowlist in test env)", async () => {
    const app = registerModules(new Elysia());
    const response = await app.handle(
      new Request("http://localhost/healthz/caddy/ask?domain=unknown.example.com"),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual(
      createResponse("Domain is not allowed", "/healthz/caddy/ask", 403),
    );
  });

  it("refuses when Caddy sends no domain", async () => {
    const app = registerModules(new Elysia());
    const response = await app.handle(new Request("http://localhost/healthz/caddy/ask"));

    expect(response.status).toBe(422);
    expect((await response.json()).success).toBe(false);
  });
});
