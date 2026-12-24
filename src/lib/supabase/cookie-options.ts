// Only trust the configured origin. A request's Host and forwarded headers
// must never switch off Secure. The browser also needs to read this session.
export function sessionCookieOptions(
  site = process.env.NEXT_PUBLIC_SITE_URL,
  development = process.env.NODE_ENV === "development",
) {
  let local = false;
  if (development) {
    try {
      const url = new URL(site || "http://localhost");
      local = url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    } catch {
      // Invalid configuration fails closed.
    }
  }
  return { secure: !local, sameSite: "lax" as const, path: "/" };
}
