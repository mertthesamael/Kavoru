import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  GENERATED_HEADER,
  OVERRIDE_FILE,
  parseEnvFile,
  quoteValue,
  readServiceEnvs,
  renderProdEnv,
  type ServiceEnv,
} from "../scripts/render-prod-env";

const services: ServiceEnv[] = [
  { service: "app", defaults: { DATABASE_URL: "postgresql://dev@postgres/db", REDIS_PASSWORD: "dev" } },
  { service: "postgres", defaults: { POSTGRES_USER: "dev", POSTGRES_PASSWORD: "dev" } },
  { service: "redis", defaults: { REDIS_USERNAME: "dev", REDIS_PASSWORD: "dev" } },
  { service: "otel", defaults: {} },
];
const secure = { JWT_SECRET: "s3cret" };

describe("renderProdEnv", () => {
  it("writes a GitHub value only into services whose env file has that key", () => {
    const { errors, files } = renderProdEnv(services, {}, { ...secure, POSTGRES_PASSWORD: "pg" });
    expect(errors).toEqual([]);
    expect(files.postgres).toBe(`${GENERATED_HEADER}\nPOSTGRES_PASSWORD='pg'\n`);
    expect(files.app).not.toContain("POSTGRES_PASSWORD");
  });

  it("leaves services with no GitHub values on their defaults", () => {
    const { files } = renderProdEnv(services, {}, secure);
    expect(Object.keys(files)).toEqual(["app"]);
  });

  it("sends a shared key to every service that reads it", () => {
    const { files } = renderProdEnv(services, {}, { ...secure, REDIS_PASSWORD: "pw" });
    expect(files.app).toContain("REDIS_PASSWORD='pw'");
    expect(files.redis).toContain("REDIS_PASSWORD='pw'");
  });

  it("accepts envSchema keys for the app even without a default line", () => {
    const { files } = renderProdEnv(services, { PORT: "8080" }, { ...secure, SENTRY_DSN: "https://k@o.ingest/1" });
    expect(files.app).toContain("JWT_SECRET='s3cret'");
    expect(files.app).toContain("PORT='8080'");
    expect(files.app).toContain("SENTRY_DSN='https://k@o.ingest/1'");
  });

  it("never writes names no service reads, and lets secrets beat variables", () => {
    const { files } = renderProdEnv(
      services,
      { DEPLOY_PATH: "/opt/kavoru", DATABASE_URL: "from-vars" },
      { ...secure, VM_HOST: "10.0.0.1", GITHUB_TOKEN: "ghs_x", DATABASE_URL: "from-secrets" },
    );
    const all = Object.values(files).join("\n");
    for (const name of ["VM_HOST", "GITHUB_TOKEN", "DEPLOY_PATH"]) expect(all).not.toContain(name);
    expect(files.app).toContain("DATABASE_URL='from-secrets'");
  });

  it("keeps empty GitHub values so a default can be switched off", () => {
    const withOtel = [{ service: "app", defaults: { OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel:4318" } }];
    const { files } = renderProdEnv(withOtel, { OTEL_EXPORTER_OTLP_ENDPOINT: "" }, secure);
    expect(files.app).toContain("OTEL_EXPORTER_OTLP_ENDPOINT=''");
  });

  it("refuses a missing or default JWT secret, but accepts one from the app's env file", () => {
    expect(renderProdEnv(services, {}, {}).errors).toHaveLength(1);
    expect(renderProdEnv(services, {}, { JWT_SECRET: "change-me-in-production" }).errors).toHaveLength(1);
    const committed = [{ service: "app", defaults: { JWT_SECRET: "committed-value" } }];
    expect(renderProdEnv(committed, {}, {}).errors).toEqual([]);
  });
});

describe("parseEnvFile", () => {
  it("reads keys, quoted values and comments", () => {
    expect(
      parseEnvFile("# c\nA=1\nexport B='two words'\nC=\"x\" \nD=v # note\n\nbad line\nE=\r\n"),
    ).toEqual({ A: "1", B: "two words", C: "x", D: "v", E: "" });
  });
});

describe("quoteValue", () => {
  it("single-quotes plain values, including $ and #", () => {
    expect(quoteValue("p@ss$word#1")).toBe("'p@ss$word#1'");
  });

  it("double-quotes values with quotes or newlines and escapes them", () => {
    expect(quoteValue(`it's "x" $HOME\\n`)).toBe(`"it's \\"x\\" $$HOME\\\\n"`);
    expect(quoteValue("line1\r\nline2")).toBe(`"line1\\nline2"`);
  });
});

describe("readServiceEnvs", () => {
  const dir = mkdtempSync(join(tmpdir(), "kavoru-envs-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("finds every docker/<service>/.env and skips folders without one", () => {
    for (const [service, body] of [["redis", "REDIS_PASSWORD=dev\n"], ["app", "NODE_ENV=development\n"]]) {
      mkdirSync(join(dir, service as string));
      writeFileSync(join(dir, service as string, ".env"), body as string);
    }
    mkdirSync(join(dir, "nothing"));
    expect(readServiceEnvs(dir)).toEqual([
      { service: "app", defaults: { NODE_ENV: "development" } },
      { service: "redis", defaults: { REDIS_PASSWORD: "dev" } },
    ]);
  });
});

describe("docker-compose.deploy.yml", () => {
  it("loads a GitHub override after the committed env file for every service", () => {
    const compose = readFileSync("docker-compose.deploy.yml", "utf8");
    for (const { service } of readServiceEnvs("docker")) {
      expect(compose).toContain(`- docker/${service}/.env\n`);
      expect(compose).toContain(`path: docker/${service}/${OVERRIDE_FILE}`);
    }
  });
});
