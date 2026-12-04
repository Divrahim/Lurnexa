import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

const proxyMocks = vi.hoisted(() => ({
  next: vi.fn(() => ({ kind: "next", headers: new Headers() })),
  redirect: vi.fn((url) => ({ kind: "redirect", url: new URL(url), headers: new Headers() })),
  rewrite: vi.fn((url) => ({ kind: "rewrite", url: new URL(url) })),
}));

vi.mock("next/server", () => ({
  NextResponse: class {
    constructor(body, init = {}) {
      this.body = body;
      this.status = init.status ?? 200;
      this.headers = new Headers(init.headers);
    }

    static next() {
      return proxyMocks.next();
    }

    static redirect(url) {
      return proxyMocks.redirect(url);
    }

    static rewrite(url) {
      return proxyMocks.rewrite(url);
    }
  },
}));

vi.mock("@/app/category/categories", () => ({
  findCategory: vi.fn((slug) => (
    slug === "restorative" ? { slug, label: "Restorative" } : undefined
  )),
}));

import { proxy, config } from "@/proxy.js";
import { findCategory } from "@/app/category/categories";

const ACCESS_SECRET = "proxy-access-secret-for-tests-123456";
const REFRESH_SECRET = "proxy-refresh-secret-for-tests-123456";

function signToken(payload, secret) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}`;
  const signature = createHmac("sha256", secret).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}

function request(pathname, cookies = {}) {
  const requestUrl = new URL(pathname, "http://localhost:3000");

  return {
    url: requestUrl.href,
    nextUrl: { pathname: requestUrl.pathname },
    cookies: {
      get(name) {
        return cookies[name] ? { value: cookies[name] } : undefined;
      },
    },
  };
}

function accessCookie(role, subject = "12") {
  return signToken(
    { sub: subject, role, exp: Math.floor(Date.now() / 1000) + 300 },
    ACCESS_SECRET
  );
}

const originalAccessSecret = process.env.JWT_ACCESS_SECRET;
const originalRefreshSecret = process.env.JWT_REFRESH_SECRET;

afterEach(() => {
  if (originalAccessSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
  else process.env.JWT_ACCESS_SECRET = originalAccessSecret;

  if (originalRefreshSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
  else process.env.JWT_REFRESH_SECRET = originalRefreshSecret;

  vi.clearAllMocks();
});

describe("Next.js Proxy route protection", () => {
  it("keeps the existing category validation matcher and behavior", () => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;

    expect(config.matcher).toContain("/category/:slug");
    expect(proxy(request("/category/restorative")).kind).toBe("next");
    expect(proxy(request("/category/not-a-category")).kind).toBe("rewrite");
    expect(findCategory).toHaveBeenCalledWith("restorative");
  });

  it("redirects unauthenticated customers to login with their requested URL", () => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;

    const result = proxy(request("/account/orders?page=2"));
    expect(result.kind).toBe("redirect");
    expect(result.url.pathname).toBe("/login");
    expect(result.url.searchParams.get("returnUrl")).toBe("/account/orders?page=2");
    expect(result.headers.get("cache-control")).toBe("private, no-store, max-age=0");
  });

  it("allows a verified Customer into account routes", () => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;

    const result = proxy(
      request("/account", {
        accessToken: accessCookie("Customer"),
      })
    );

    expect(result.kind).toBe("next");
    expect(result.headers.get("cache-control")).toBe("private, no-store, max-age=0");
  });

  it("allows staff into the admin portal but protects user management by role", () => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;

    const ordersAdmin = { accessToken: accessCookie("OrdersAdmin") };

    expect(proxy(request("/admin", ordersAdmin)).kind).toBe("next");

    const denied = proxy(request("/admin/users", ordersAdmin));
    expect(denied.kind).toBe("redirect");
    expect(denied.url.pathname).toBe("/forbidden");

    expect(
      proxy(
        request("/admin/users", {
          accessToken: accessCookie("StoreOwner"),
        })
      ).kind
    ).toBe("next");
  });

  it("keeps the admin login page public with or without a trailing slash", () => {
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;

    expect(proxy(request("/admin/login")).kind).toBe("next");
    expect(proxy(request("/admin/login/")).kind).toBe("next");
  });

  it("fails closed with 503 when shared JWT secrets are not configured", () => {
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;

    const result = proxy(request("/account"));
    expect(result.status).toBe(503);
    expect(result.headers.get("cache-control")).toBe("no-store");
  });
});
