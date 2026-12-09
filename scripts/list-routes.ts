// Prints every route the app registers, as the running server would see it.
// Usage: bun run routes:list            (plain "METHOD path" lines)
//        bun run routes:list --markdown (table rows for AGENTS.md)
//
// Builds the app with registerModules() only — no server, Kafka or Redis start.
export {};

process.env.NODE_ENV ??= "test";

const { Elysia } = await import("elysia");
const { registerModules } = await import("../src/modules");

const INTERNAL = new Set(["OPTIONS /", "OPTIONS /*"]);

const routes = registerModules(new Elysia())
  .routes.map((route) => ({
    method: route.method,
    path: route.path.length > 1 ? route.path.replace(/\/$/, "") : route.path,
  }))
  .filter((route) => !INTERNAL.has(`${route.method} ${route.path}`));

if (process.argv.includes("--markdown")) {
  console.log("| Method | Path | Module |");
  console.log("| --- | --- | --- |");
  for (const { method, path } of routes) {
    const module = path.split("/")[1] || "—";
    console.log(`| ${method} | \`${path}\` | ${module} |`);
  }
} else {
  for (const { method, path } of routes) console.log(`${method} ${path}`);
}

process.exit(0);
