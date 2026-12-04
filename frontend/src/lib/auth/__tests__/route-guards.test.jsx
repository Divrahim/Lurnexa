import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import {
  AUTH_ROLES,
  createLoginRedirectUrl,
  getRoutePolicy,
  getSafeReturnUrl,
} from "../route-policy.js";
import { getVerifiedSessionFromCookies, verifySignedAuthToken } from "../access-token.js";

const ACCESS_SECRET = "route-guard-access-secret-123456";
const REFRESH_SECRET = "route-guard-refresh-secret-123456";

function signToken(payload, secret, header = { alg: "HS256", typ: "JWT" }) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode(header)}.${encode(payload)}`;
  const signature = createHmac("sha256", secret).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}

function cookieJar(values) {
  return {
    get(name) {
      return values[name] ? { value: values[name] } : undefined;
    },
  };
}

describe("route access policies", () => {
  it("allows only customers into account routes", () => {
    const policy = getRoutePolicy("/account/orders/123");
    expect(policy?.allowedRoles).toContain(AUTH_ROLES.CUSTOMER);
    expect(policy?.allowedRoles).not.toContain(AUTH_ROLES.STORE_OWNER);
  });

  it("allows staff into admin and restricts user management to StoreOwner", () => {
    expect(getRoutePolicy("/admin")?.allowedRoles).toEqual([
      AUTH_ROLES.STORE_OWNER,
      AUTH_ROLES.ORDERS_ADMIN,
    ]);
    expect(getRoutePolicy("/admin/reports")?.allowedRoles).toContain(
      AUTH_ROLES.ORDERS_ADMIN
    );
    expect(getRoutePolicy("/admin/users")?.allowedRoles).toEqual([
      AUTH_ROLES.STORE_OWNER,
    ]);
    expect(getRoutePolicy("/admin/users/42")?.allowedRoles).toEqual([
      AUTH_ROLES.STORE_OWNER,
    ]);
  });

  it("keeps login routes public and avoids matching similar path names", () => {
    expect(getRoutePolicy("/admin/login")).toBeNull();
    expect(getRoutePolicy("/admin/login/")).toBeNull();
    expect(getRoutePolicy("/login")).toBeNull();
    expect(getRoutePolicy("/login/")).toBeNull();
    expect(getRoutePolicy("/accounting")).toBeNull();
    expect(getRoutePolicy("/administrator")).toBeNull();
  });
});

describe("return URL handling", () => {
  it("preserves a same-origin destination and its query string", () => {
    expect(
      getSafeReturnUrl(
        "/admin/users?page=2&active=true",
        "https://store.example",
        "/admin"
      )
    ).toBe("/admin/users?page=2&active=true");
  });

  it("rejects external, protocol-relative, encoded protocol-relative, and login-loop URLs", () => {
    for (const candidate of [
      "https://evil.example/path",
      "//evil.example/path",
      "/%2f%2fevil.example/path",
      "/admin/login?returnUrl=/admin",
      "/admin/login/",
      "/login",
      "/login/",
      "/\\evil.example",
    ]) {
      expect(
        getSafeReturnUrl(candidate, "https://store.example", "/account")
      ).toBe("/account");
    }
  });

  it("adds the protected destination to the appropriate login URL", () => {
    const redirect = createLoginRedirectUrl(
      "https://store.example/admin/users?page=2",
      "/admin/login"
    );
    expect(redirect.pathname).toBe("/admin/login");
    expect(redirect.searchParams.get("returnUrl")).toBe("/admin/users?page=2");
    expect(redirect.origin).toBe("https://store.example");
  });
});

describe("signed session token verification", () => {
  const now = 1_800_000_000_000;

  it("accepts a valid access token and returns only the routing claims", () => {
    const token = signToken(
      { sub: "21", role: AUTH_ROLES.CUSTOMER, exp: now / 1000 + 60 },
      ACCESS_SECRET
    );

    expect(verifySignedAuthToken(token, ACCESS_SECRET, { now })).toEqual({
      sub: "21",
      role: AUTH_ROLES.CUSTOMER,
      exp: now / 1000 + 60,
    });
  });

  it("accepts a valid refresh token only with the refresh secret and token type", () => {
    const token = signToken(
      {
        sub: "22",
        role: AUTH_ROLES.STORE_OWNER,
        tokenType: "refresh",
        exp: now / 1000 + 60,
      },
      REFRESH_SECRET
    );

    expect(
      verifySignedAuthToken(token, REFRESH_SECRET, {
        tokenType: "refresh",
        now,
      })?.role
    ).toBe(AUTH_ROLES.STORE_OWNER);

    expect(verifySignedAuthToken(token, REFRESH_SECRET, { now })).toBeNull();
  });

  it("rejects tampered, expired, wrong-algorithm, and unverifiable tokens", () => {
    const validPayload = {
      sub: "23",
      role: AUTH_ROLES.ORDERS_ADMIN,
      exp: now / 1000 + 60,
    };
    const token = signToken(validPayload, ACCESS_SECRET);
    const [header, payload, signature] = token.split(".");

    expect(
      verifySignedAuthToken(
        `${header}.${payload}.${signature.slice(0, -1)}x`,
        ACCESS_SECRET,
        { now }
      )
    ).toBeNull();

    expect(
      verifySignedAuthToken(
        signToken({ ...validPayload, exp: now / 1000 - 1 }, ACCESS_SECRET),
        ACCESS_SECRET,
        { now }
      )
    ).toBeNull();

    expect(
      verifySignedAuthToken(
        signToken(validPayload, ACCESS_SECRET, { alg: "none", typ: "JWT" }),
        ACCESS_SECRET,
        { now }
      )
    ).toBeNull();

    expect(verifySignedAuthToken(token, "", { now })).toBeNull();
    expect(verifySignedAuthToken(token, REFRESH_SECRET, { now })).toBeNull();
    expect(
      verifySignedAuthToken(`${token}!`, ACCESS_SECRET, { now })
    ).toBeNull();
    expect(
      verifySignedAuthToken(
        signToken({ ...validPayload, nbf: now / 1000 + 60 }, ACCESS_SECRET),
        ACCESS_SECRET,
        { now }
      )
    ).toBeNull();
  });

  it("falls back to the refresh cookie when the access token has expired", () => {
    const expiredAccess = signToken(
      { sub: "24", role: AUTH_ROLES.CUSTOMER, exp: now / 1000 - 10 },
      ACCESS_SECRET
    );
    const refresh = signToken(
      {
        sub: "24",
        role: AUTH_ROLES.CUSTOMER,
        tokenType: "refresh",
        exp: now / 1000 + 60,
      },
      REFRESH_SECRET
    );

    expect(
      getVerifiedSessionFromCookies(
        cookieJar({ accessToken: expiredAccess, refreshToken: refresh }),
        { accessSecret: ACCESS_SECRET, refreshSecret: REFRESH_SECRET, now }
      )?.role
    ).toBe(AUTH_ROLES.CUSTOMER);
  });
});
