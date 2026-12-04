import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "@/components/providers/auth-provider.jsx";
import AuthLoginForm from "@/components/auth/AuthLoginForm";

const routerMocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMocks,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function createAdapter(role) {
  return {
    getSession: vi.fn().mockResolvedValue(null),
    login: vi.fn().mockResolvedValue({
      user: {
        id: 12,
        email: "signed-in@example.test",
        role,
      },
    }),
    logout: vi.fn().mockResolvedValue(undefined),
    refreshSession: vi.fn().mockResolvedValue(null),
  };
}

function renderLogin({ role, audience = "customer", returnUrl = "" }) {
  const adapter = createAdapter(role);
  render(
    <AuthProvider adapter={adapter}>
      <AuthLoginForm audience={audience} returnUrl={returnUrl} />
    </AuthProvider>
  );
  return adapter;
}

async function submitLogin() {
  fireEvent.change(screen.getByLabelText(/Email address/), {
    target: { value: "signed-in@example.test" },
  });
  fireEvent.change(screen.getByLabelText(/Password/), {
    target: { value: "StrongPassword123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("AuthLoginForm return destinations and role checks", () => {
  it("returns a Customer to the requested same-origin account route", async () => {
    const adapter = renderLogin({
      role: "Customer",
      audience: "customer",
      returnUrl: "/account/orders?tab=recent",
    });

    await submitLogin();

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith("/account/orders?tab=recent");
    });
    expect(routerMocks.refresh).toHaveBeenCalledOnce();
    expect(adapter.login).toHaveBeenCalledOnce();
  });

  it("denies an OrdersAdmin return destination restricted to StoreOwner", async () => {
    renderLogin({
      role: "OrdersAdmin",
      audience: "admin",
      returnUrl: "/admin/users",
    });

    await submitLogin();

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith("/forbidden");
    });
  });

  it("rejects an external return URL and uses the audience fallback", async () => {
    renderLogin({
      role: "Customer",
      audience: "customer",
      returnUrl: "https://evil.example/collect",
    });

    await submitLogin();

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith("/account");
    });
    expect(routerMocks.replace).not.toHaveBeenCalledWith(
      "https://evil.example/collect"
    );
  });
});
