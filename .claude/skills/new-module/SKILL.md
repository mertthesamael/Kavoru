---
name: new-module
description: Create a new Kavoru feature module (HTTP routes, service, schemas, tests) under src/modules/. Use when the user asks for a new endpoint group, resource, feature or CRUD API.
argument-hint: <module-name> [what it should do]
---

# New feature module: $ARGUMENTS

Read `docs/agents/cli.md` first if you have not this session.

1. **Name.** Take the module name from the arguments: lowercase kebab or single word, which becomes the URL prefix (`/billing`). If none was given, ask.
2. **Scaffold with the CLI**, never by hand:
   ```bash
   ./kavoru module <name>        # .\kavoru.cmd module <name> in PowerShell
   ```
   This writes `src/modules/<name>/{routes,service,types}.ts`, `src/models/schemas/<name>.ts` and regenerates `routes.registry.ts`. Add `--force` only if the user confirmed overwriting an existing module.
3. **Shape it to the request.** Replace the mock CRUD with what was asked:
   - Schemas in `src/models/schemas/<name>.ts` (`t.*`), types via `typeof schema.static`.
   - Thin handlers in `routes.ts` that destructure context and call `<Name>Service` static methods; set `tags`.
   - Business logic in `service.ts`; throw `status(code, msg)` for expected HTTP errors.
   - Protected? `.use(authMiddleware)` and read `{ user }` (see `src/modules/protected/`).
   - Needs an external service? Stop and run `/add-integration` first. Needs persistence? Run `/prisma-model`.
   - Delete scaffolded routes the feature does not need.
4. **Tests.** Add `__tests__/<name>.test.ts` covering every route's success envelope plus at least one validation (422) or not-found path. Delegate to the `test-writer` subagent if there are many routes.
5. **Docs.** Run `bun run routes:list --markdown` and add the new rows, with a Notes column, to "Current endpoints" in AGENTS.md.
6. **Verify.** `bun test __tests__/<name>.test.ts`, then `bun run typecheck`, then `bun run routes:list` to confirm the routes mount. Finish with the `convention-reviewer` subagent on the diff.
