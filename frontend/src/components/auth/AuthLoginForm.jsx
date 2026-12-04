"use client";

import React, { useState } from "react";
import { focusClassName } from "@/components/ui/form-control";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Label from "@/components/ui/Label";
import { useAuth } from "@/components/providers/auth-provider.jsx";
import {
  AUTH_ROLES,
  STAFF_ROLES,
  getRoutePolicy,
  getSafeReturnUrl,
} from "@/lib/auth/route-policy.js";

export default function AuthLoginForm({ audience = "customer", returnUrl = "" }) {
  const isAdmin = audience === "admin";
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setError("");
    setIsSubmitting(true);

    try {
      const user = await login({ email: email.trim(), password });
      const allowedRoles = isAdmin
        ? STAFF_ROLES
        : [AUTH_ROLES.CUSTOMER];

      if (!allowedRoles.includes(user.role)) {
        router.replace("/forbidden");
        router.refresh();
        return;
      }

      const fallback = isAdmin ? "/admin" : "/account";
      const destination = getSafeReturnUrl(
        returnUrl,
        window.location.origin,
        fallback
      );
      const destinationPolicy = getRoutePolicy(destination);

      if (
        destinationPolicy &&
        !destinationPolicy.allowedRoles.includes(user.role)
      ) {
        router.replace("/forbidden");
        router.refresh();
        return;
      }

      router.replace(destination);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[56rem] place-items-center px-16px py-32px sm:px-24px">
      <section
        aria-labelledby="auth-login-title"
        className="grid w-full gap-24px rounded-lg border border-border bg-card p-24px shadow-sm sm:p-32px"
      >
        <header className="grid gap-8px">
          <Link href="/" className={`w-fit text-16px font-bold text-primary hover:underline ${focusClassName}`}>
            Lurnexa
          </Link>
          <p className="text-14px font-semibold uppercase tracking-wide text-muted-foreground">
            {isAdmin ? "Staff portal" : "Customer account"}
          </p>
          <h1 id="auth-login-title" className="text-32px font-bold text-foreground">
            {isAdmin ? "Staff sign in" : "Sign in to your account"}
          </h1>
          <p className="text-16px text-muted-foreground">
            {isAdmin
              ? "Use your assigned Lurnexa staff account to continue."
              : "Sign in to access your Lurnexa customer account."}
          </p>
        </header>

        <form className="grid gap-16px" onSubmit={handleSubmit}>
          <div className="grid gap-6px">
            <Label htmlFor="login-email" required>Email address</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "auth-login-error" : undefined}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              placeholder="name@example.com"
            />
          </div>

          <div className="grid gap-6px">
            <Label htmlFor="login-password" required>Password</Label>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "auth-login-error" : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              placeholder="Enter your password"
            />
          </div>

          {error && (
            <p id="auth-login-error" role="alert" className="text-14px text-destructive">
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={!email.trim() || !password}
            loading={isSubmitting}
            loadingLabel="Signing in"
          >
            Sign in
          </Button>
        </form>

        <p className="text-14px text-muted-foreground">
          {isAdmin ? (
            <>
              Customer?{" "}
              <Link href="/login" className={`font-semibold text-primary underline ${focusClassName}`}>
                Customer sign in
              </Link>
            </>
          ) : (
            <>
              Staff member?{" "}
              <Link href="/admin/login" className={`font-semibold text-primary underline ${focusClassName}`}>
                Staff sign in
              </Link>
            </>
          )}
        </p>
      </section>
    </main>
  );
}
