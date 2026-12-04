import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "@/components/providers/auth-provider.jsx";
import PortalHome from "@/components/auth/PortalHome";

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

function createAdapter(user) {
  return {
    getSession: vi.fn().mockResolvedValue({ user }),
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    refreshSession: vi.fn().mockResolvedValue({ user }),
  };
}

describe("PortalHome audience authorization", () => {
  it("redirects a Customer away from the staff workspace", async () => {
    const adapter = createAdapter({
      id: 1,
      email: "customer@example.test",
      role: "Customer",
    });

    render(
      <AuthProvider adapter={adapter}>
        <PortalHome audience="admin" />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith("/forbidden");
    });
    expect(routerMocks.refresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole("heading", { name: "Staff workspace" })).toBeNull();
  });

  it("allows an OrdersAdmin into the staff workspace", async () => {
    const adapter = createAdapter({
      id: 2,
      email: "orders@example.test",
      role: "OrdersAdmin",
    });

    render(
      <AuthProvider adapter={adapter}>
        <PortalHome audience="admin" />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Staff workspace" })).toBeTruthy();
    });
    expect(routerMocks.replace).not.toHaveBeenCalled();
  });

  it("redirects staff away from the customer account", async () => {
    const adapter = createAdapter({
      id: 3,
      email: "owner@example.test",
      role: "StoreOwner",
    });

    render(
      <AuthProvider adapter={adapter}>
        <PortalHome audience="customer" />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith("/forbidden");
    });
    expect(screen.queryByRole("heading", { name: "Your account" })).toBeNull();
  });
});
