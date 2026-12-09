// Prints the compose services the app needs, space-separated, for the VM deploy.
// Usage: docker compose -f docker-compose.yaml -f docker-compose.deploy.yml config --format json \
//          | bun scripts/deploy-services.ts
//
// A service is needed when the app's effective environment (env files merged by
// compose) points at its name or hostname — e.g. DATABASE_URL=…@postgres:5432 or
// KAFKA_BROKERS=kafka:9092 — unless <SERVICE>_ENABLED is false/0/empty, the same
// opt-out src/config/env.ts honours. Prints only service names, never env values.

type ComposeService = {
  hostname?: string;
  environment?: Record<string, string | null> | string[];
};

type ComposeConfig = { services?: Record<string, ComposeService> };

const DISABLED = new Set(["false", "0", ""]);

function toEnvMap(environment: ComposeService["environment"]) {
  if (!environment) return {};
  if (!Array.isArray(environment)) return environment;
  return Object.fromEntries(
    environment.map((entry) => {
      const index = entry.indexOf("=");
      return index < 0 ? [entry, null] : [entry.slice(0, index), entry.slice(index + 1)];
    }),
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Matches `name` used as a host: `//name:5432`, `@name/`, `name:9092`, `a,name:1`. */
function referencesHost(value: string, host: string) {
  const pattern = new RegExp(`(^|[/@,\\s])${escapeRegExp(host)}(:\\d+|/|,|$)`);
  return value.split(/\s+/).some((part) => pattern.test(part));
}

export function resolveDeployServices(config: ComposeConfig, appService = "app") {
  const services = config.services ?? {};
  const env = toEnvMap(services[appService]?.environment);
  const values = Object.values(env).filter(
    (value): value is string => typeof value === "string" && value !== "",
  );

  return Object.entries(services)
    .filter(([name]) => name !== appService)
    .filter(([name]) => {
      const flag = env[`${name.toUpperCase()}_ENABLED`];
      return !(typeof flag === "string" && DISABLED.has(flag.trim().toLowerCase()));
    })
    .filter(([name, service]) => {
      const hosts = [name, service.hostname].filter((h): h is string => Boolean(h));
      return values.some((value) => hosts.some((host) => referencesHost(value, host)));
    })
    .map(([name]) => name);
}

if (import.meta.main) {
  const config = JSON.parse(await Bun.stdin.text()) as ComposeConfig;
  console.log(resolveDeployServices(config).join(" "));
}
