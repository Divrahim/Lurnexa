"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";
import { focusClassName } from "@/components/ui/form-control";
import { useAuth } from "@/components/providers/auth-provider.jsx";
import { AUTH_ROLES, STAFF_ROLES } from "@/lib/auth/route-policy.js";

export default function PortalHome({ audience = "customer" }) {
  const isAdmin = audience === "admin";
  const loginPath = isAdmin ? "/admin/login" : "/login";
  const heading = isAdmin ? "Staff workspace" : "Your account";
  const { user, status, logout } = useAuth();
  const router = useRouter();
  const hasAudienceAccess = Boolean(
    user &&
      (isAdmin
        ? STAFF_ROLES.includes(user.role)
        : user.role === AUTH_ROLES.CUSTOMER)
  );
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    if (status === "authenticated" && user && !hasAudienceAccess) {
      router.replace("/forbidden");
      router.refresh();
    }
  }, [status, user, hasAudienceAccess, router]);

  async function handleLogout() {
    if (isSigningOut) return;

    setLogoutError("");
    setIsSigningOut(true);

    try {
      await logout();
      router.replace(loginPath);
      router.refresh();
    } catch {
      setLogoutError("We could not sign you out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  if (status === "loading") {
    return (
      <main className="storefront-state-page">
        <section className="storefront-state" role="status" aria-live="polite">
          <Spinner size="lg" label={null} />
          <p className="text-[1.6rem] font-semibold text-primary">
            Verifying your session…
          </p>
        </section>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="storefront-state-page">
        <EmptyState
          title="We couldn’t verify your session"
          description="Please try signing in again. If the issue continues, check your connection and try once more."
          action={
            <Link href={loginPath} className={`storefront-state-action ${focusClassName}`}>
              Sign in
            </Link>
          }
        />
      </main>
    );
  }

  if (status !== "authenticated" || !user) {
    return (
      <main className="storefront-state-page">
        <EmptyState
          title="Sign in required"
          description="Sign in to continue to this protected area."
          action={
            <Link href={loginPath} className={`storefront-state-action ${focusClassName}`}>
              Sign in
            </Link>
          }
        />
      </main>
    );
  }

  if (!hasAudienceAccess) {
    return (
      <main className="storefront-state-page">
        <section className="storefront-state" role="status" aria-live="polite">
          <Spinner size="lg" label={null} />
          <p className="text-[1.6rem] font-semibold text-primary">
            Verifying your access…
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[96rem] content-start gap-24px px-16px py-32px sm:px-24px sm:py-48px">
      <section className="grid gap-24px rounded-lg border border-border bg-card p-24px shadow-sm sm:p-32px">
        <header className="grid gap-8px">
          <p className="text-14px font-semibold uppercase tracking-wide text-muted-foreground">
            {isAdmin ? "Lurnexa staff" : "Lurnexa customer"}
          </p>
          <h1 className="text-32px font-bold text-foreground">{heading}</h1>
          <p className="text-16px text-muted-foreground">
            Welcome, {user.fullName || user.firstName || user.email}.
          </p>
        </header>

        <dl className="grid gap-16px rounded-md border border-border bg-background p-16px sm:grid-cols-2">
          <div className="grid gap-4px">
            <dt className="text-14px text-muted-foreground">Email</dt>
            <dd className="break-all text-16px font-semibold text-foreground">
              {user.email}
            </dd>
          </div>
          <div className="grid gap-4px">
            <dt className="text-14px text-muted-foreground">Role</dt>
            <dd className="text-16px font-semibold text-foreground">{user.role}</dd>
          </div>
        </dl>

        {logoutError && (
          <p role="alert" className="text-14px text-destructive">
            {logoutError}
          </p>
        )}

        <div className="flex flex-wrap gap-12px">
          <Button type="button" onClick={handleLogout} loading={isSigningOut}>
            Sign out
          </Button>
          <Link href="/" className={`storefront-state-action ${focusClassName}`}>
            Back to storefront
          </Link>
        </div>
      </section>
    </main>
  );
}
