export const AUTH_ROLES = Object.freeze({
  CUSTOMER: "Customer",
  STORE_OWNER: "StoreOwner",
  ORDERS_ADMIN: "OrdersAdmin",
});

export const STAFF_ROLES = Object.freeze([
  AUTH_ROLES.STORE_OWNER,
  AUTH_ROLES.ORDERS_ADMIN,
]);

const ROUTE_POLICIES = Object.freeze([
  {
    prefix: "/admin/users",
    loginPath: "/admin/login",
    allowedRoles: Object.freeze([AUTH_ROLES.STORE_OWNER]),
  },
  {
    prefix: "/account",
    loginPath: "/login",
    allowedRoles: Object.freeze([AUTH_ROLES.CUSTOMER]),
  },
  {
    prefix: "/admin",
    loginPath: "/admin/login",
    allowedRoles: STAFF_ROLES,
  },
]);

function matchesPathPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function getRoutePolicy(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) {
    return null;
  }

  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  // Login routes must remain public, including their trailing-slash form.
  if (normalizedPath === "/admin/login" || normalizedPath === "/login") {
    return null;
  }

  return ROUTE_POLICIES.find((policy) =>
    matchesPathPrefix(normalizedPath, policy.prefix)
  ) ?? null;
}

export function createLoginRedirectUrl(requestUrl, loginPath) {
  const incomingUrl = new URL(requestUrl);
  const loginUrl = new URL(loginPath, incomingUrl.origin);
  const returnUrl = `${incomingUrl.pathname}${incomingUrl.search}`;

  loginUrl.searchParams.set("returnUrl", returnUrl);
  return loginUrl;
}

function isLoginPath(pathname) {
  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  return normalizedPath === "/login" || normalizedPath === "/admin/login";
}

/**
 * Only permits same-origin, root-relative return destinations.
 * Invalid, external, encoded protocol-relative, or login-loop URLs fall back.
 */
export function getSafeReturnUrl(candidate, origin, fallback = "/") {
  if (typeof candidate !== "string") {
    return fallback;
  }

  const value = candidate.trim();
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return fallback;
  }

  let decoded = value;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      break;
    }

    if (
      decoded.startsWith("//") ||
      decoded.startsWith("/\\") ||
      decoded.includes("\\")
    ) {
      return fallback;
    }
  }

  try {
    const trustedOrigin = new URL(origin).origin;
    const destination = new URL(value, trustedOrigin);

    if (
      destination.origin !== trustedOrigin ||
      destination.username ||
      destination.password ||
      isLoginPath(destination.pathname)
    ) {
      return fallback;
    }

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}
