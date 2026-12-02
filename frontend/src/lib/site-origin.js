export function getSiteOrigin() {
  // Set this at build time to the confirmed public production origin.
  const value = process.env.LURNEXA_SITE_URL?.trim();
  if (!value) return undefined;

  const url = URL.parse(value);
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    return undefined;
  }

  return new URL(url.origin);
}
