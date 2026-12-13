/**
 * Resolves the canonical public base URL for auth links and OAuth callbacks.
 * Prefers `NEXT_PUBLIC_APP_URL`, then forwarded/request origin headers, then
 * `VERCEL_URL`, and finally localhost for local development.
 */
export function getAppBaseUrl(req?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (req) {
    const forwardedHost = req.headers.get("x-forwarded-host");
    const forwardedProto = req.headers.get("x-forwarded-proto") || "https";
    if (forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`;
    }

    try {
      const origin = new URL(req.url).origin;
      if (origin && origin !== "null") {
        return origin;
      }
    } catch {
      // Fall through to VERCEL_URL / localhost fallback
    }
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return "http://localhost:3000";
}

