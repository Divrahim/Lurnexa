import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiAuthAdapter } from "../api-auth-adapter.js";

const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
const USER = {
  id: 42,
  firstName: "Dental",
  lastName: "Customer",
  fullName: "Dental Customer",
  email: "customer@example.test",
  role: "Customer",
  isActive: true,
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function success(user = USER) {
  return {
    success: true,
    data: { user },
    message: "OK",
    errors: null,
  };
}

afterEach(() => {
  if (originalApiUrl === undefined) {
    delete process.env.NEXT_PUBLIC_API_URL;
  } else {
    process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

describe("backend authentication adapter", () => {
  it("logs in through the real API contract and includes cookies", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    const calls = [];
    const adapter = createApiAuthAdapter({
      fetchImpl: async (url, init) => {
        calls.push({ path: new URL(url).pathname, init });
        return jsonResponse(success());
      },
    });

    const session = await adapter.login({
      email: "customer@example.test",
      password: "ExamplePass123",
    });

    expect(session.user).toEqual(USER);
    expect(calls).toHaveLength(1);
    expect(calls[0].path).toBe("/auth/login");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.credentials).toBe("include");
    expect(JSON.parse(calls[0].init.body)).toEqual({
      email: "customer@example.test",
      password: "ExamplePass123",
    });
  });

  it("loads the current user and refreshes an expired access token once", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    const calls = [];
    let currentUserCalls = 0;

    const adapter = createApiAuthAdapter({
      fetchImpl: async (url, init) => {
        const path = new URL(url).pathname;
        calls.push({ path, method: init.method, credentials: init.credentials });

        if (path === "/auth/me" && currentUserCalls++ === 0) {
          return jsonResponse(
            { success: false, message: "Unauthorized" },
            401
          );
        }

        return jsonResponse(success());
      },
    });

    const session = await adapter.getSession();

    expect(session.user).toEqual(USER);
    expect(calls.map((call) => call.path)).toEqual([
      "/auth/me",
      "/auth/refresh",
      "/auth/me",
    ]);
    expect(calls.every((call) => call.credentials === "include")).toBe(true);
  });

  it("returns no session and clears cookies when both tokens are rejected", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    const calls = [];
    const adapter = createApiAuthAdapter({
      fetchImpl: async (url, init) => {
        const path = new URL(url).pathname;
        calls.push(path);

        if (path === "/auth/logout") {
          return jsonResponse({
            success: true,
            data: null,
            message: "Logged out",
            errors: null,
          });
        }

        return jsonResponse(
          { success: false, message: "Unauthorized" },
          401
        );
      },
    });

    await expect(adapter.getSession()).resolves.toBeNull();
    expect(calls).toEqual(["/auth/me", "/auth/refresh", "/auth/logout"]);
  });

  it("uses the backend logout and manual refresh endpoints", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    const calls = [];
    const adapter = createApiAuthAdapter({
      fetchImpl: async (url, init) => {
        calls.push({
          path: new URL(url).pathname,
          method: init.method,
          credentials: init.credentials,
        });
        return jsonResponse(
          new URL(url).pathname === "/auth/logout"
            ? { success: true, data: null, message: "Logged out", errors: null }
            : success()
        );
      },
    });

    await expect(adapter.refreshSession()).resolves.toEqual({ user: USER });
    await adapter.logout();

    expect(calls.map((call) => call.path)).toEqual([
      "/auth/refresh",
      "/auth/logout",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls.every((call) => call.credentials === "include")).toBe(true);
  });

  it("rejects malformed successful authentication responses", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    const adapter = createApiAuthAdapter({
      fetchImpl: async () => jsonResponse({ success: true, data: { user: {} } }),
    });

    await expect(
      adapter.login({ email: "customer@example.test", password: "ExamplePass123" })
    ).rejects.toThrow(/valid authenticated user/i);
  });

  it("coalesces concurrent manual refresh requests", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
    const calls = [];
    let releaseRefresh;

    const refreshResponse = new Promise((resolve) => {
      releaseRefresh = () => resolve(jsonResponse(success()));
    });

    const adapter = createApiAuthAdapter({
      fetchImpl: async (url) => {
        const path = new URL(url).pathname;
        calls.push(path);
        if (path === "/auth/refresh") return refreshResponse;
        return jsonResponse(success());
      },
    });

    const first = adapter.refreshSession();
    const second = adapter.refreshSession();
    await Promise.resolve();

    expect(calls).toEqual(["/auth/refresh"]);

    releaseRefresh();
    await expect(Promise.all([first, second])).resolves.toEqual([
      { user: USER },
      { user: USER },
    ]);
    expect(calls).toEqual(["/auth/refresh"]);
  });

});
