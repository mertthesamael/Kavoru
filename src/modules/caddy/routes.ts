import Elysia from "elysia";
import { caddyAskQuerySchema } from "../../models/schemas/caddy";
import { CaddyService } from "./service";

export default new Elysia({
  name: "caddy",
  prefix: "/healthz/caddy",
  tags: ["Caddy"],
}).get("/ask", ({ query: { domain } }) => CaddyService.ask(domain), {
  query: caddyAskQuerySchema,
  detail: {
    summary: "On-demand TLS check",
    description:
      "Called by Caddy before issuing a certificate. 200 allows the hostname, anything else refuses it.",
  },
});
