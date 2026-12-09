import { describe, expect, it } from "bun:test";
import { resolveDeployServices } from "../scripts/deploy-services";

const infra = {
  postgres: { hostname: "postgres" },
  redis: { hostname: "redis" },
  kafka: { hostname: "kafka" },
  llama: { hostname: "llama" },
  otel: {},
  spotlight: {},
  // Depends on the app, not the other way round: the deploy starts it after the app.
  caddy: {},
};

function config(environment: Record<string, string | null> | string[]) {
  return { services: { app: { environment }, ...infra } };
}

describe("resolveDeployServices", () => {
  it("picks the services the app's URLs point at", () => {
    expect(
      resolveDeployServices(
        config({
          DATABASE_URL: "postgresql://u:p@postgres:5432/db",
          REDIS_URL: "redis://redis:6379",
          LLAMA_MODEL: "llama3.2",
        }),
      ),
    ).toEqual(["postgres", "redis"]);
  });

  it("recognises broker lists and http endpoints", () => {
    expect(
      resolveDeployServices(
        config({
          KAFKA_BROKERS: "kafka:9092,other:9092",
          LLAMA_URL: "http://llama:11434",
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel:4318/v1/traces",
          SENTRY_SPOTLIGHT: "http://spotlight:8969/stream",
        }),
      ),
    ).toEqual(["kafka", "llama", "otel", "spotlight"]);
  });

  it("skips a service whose <NAME>_ENABLED flag is off", () => {
    expect(
      resolveDeployServices(
        config({
          KAFKA_BROKERS: "kafka:9092",
          KAFKA_ENABLED: "false",
          REDIS_URL: "redis://redis:6379",
          REDIS_ENABLED: "0",
        }),
      ),
    ).toEqual([]);
  });

  it("ignores empty values, scheme names and lookalike words", () => {
    expect(
      resolveDeployServices(
        config({
          OTEL_EXPORTER_OTLP_ENDPOINT: "",
          REDIS_URL: "redis://cache.internal:6379",
          KAFKA_TOPIC: "kafka-events",
          NOTE: null,
        }),
      ),
    ).toEqual([]);
  });

  it("accepts compose's list form of environment", () => {
    expect(
      resolveDeployServices(config(["DATABASE_URL=postgresql://u:p@postgres:5432/db", "FLAG"])),
    ).toEqual(["postgres"]);
  });

  it("matches a custom hostname and returns nothing without an app service", () => {
    expect(
      resolveDeployServices({
        services: {
          app: { environment: { DATABASE_URL: "postgresql://u:p@db-primary:5432/db" } },
          postgres: { hostname: "db-primary" },
        },
      }),
    ).toEqual(["postgres"]);
    expect(resolveDeployServices({ services: infra })).toEqual([]);
  });

  it("never starts the reverse proxy before the app", () => {
    expect(
      resolveDeployServices(config({ CADDY_ALLOWED_DOMAINS: "example.com", DATABASE_URL: "postgresql://u:p@postgres:5432/db" })),
    ).toEqual(["postgres"]);
  });
});
