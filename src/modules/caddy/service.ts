import { status } from "elysia";
import { config } from "../../config";

/** Lower-cases a hostname and drops a trailing dot (`Example.COM.` → `example.com`). */
function normalize(domain: string) {
  return domain.trim().toLowerCase().replace(/\.$/, "");
}

export abstract class CaddyService {
  /**
   * True when `domain` matches an allowlist entry: an exact hostname, or
   * `*.example.com` for any subdomain of example.com (not example.com itself).
   */
  static matches(domain: string, allowed: readonly string[]) {
    const host = normalize(domain);
    return allowed.some((pattern) =>
      pattern.startsWith("*.") ? host.endsWith(pattern.slice(1)) : host === pattern,
    );
  }

  /**
   * Caddy calls this before issuing an on-demand certificate and only proceeds on 200.
   * Anything else (403 here) refuses, so unknown hostnames pointed at the server can't
   * make it request certificates. Replace the allowlist with a lookup (e.g. customer
   * domains in the database) when hostnames are managed at runtime.
   */
  static ask(domain: string, allowed: readonly string[] = config.env.caddy.allowedDomains) {
    if (!CaddyService.matches(domain, allowed)) {
      throw status(403, "Domain is not allowed");
    }
    return { domain: normalize(domain), allowed: true };
  }
}
