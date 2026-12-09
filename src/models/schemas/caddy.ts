import { t } from "elysia";

/** Caddy's on-demand TLS check sends the hostname it is about to get a certificate for. */
export const caddyAskQuerySchema = t.Object({
  domain: t.String({ minLength: 1, maxLength: 253 }),
});
