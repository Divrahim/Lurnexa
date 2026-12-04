import { NextResponse } from "next/server";
import { findCategory } from "./app/category/categories";
import { getVerifiedSessionFromCookies } from "./lib/auth/access-token.js";
import {
  createLoginRedirectUrl,
  getRoutePolicy,
} from "./lib/auth/route-policy.js";

export const config = {
  matcher: [
    "/category/:slug",
    "/account/:path*",
    "/admin/:path*",
  ],
};

function preventCaching(response) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export function proxy(request) {
  const pathname = request.nextUrl.pathname;

  // Preserve the existing category validation behavior.
  if (pathname.startsWith("/category/")) {
    const slug = pathname.split("/")[2];

    try {
      if (findCategory(decodeURIComponent(slug))) {
        return NextResponse.next();
      }
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }

    return NextResponse.rewrite(new URL("/_not-found", request.url));
  }

  const policy = getRoutePolicy(pathname);
  if (!policy) {
    return NextResponse.next();
  }

  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  // Never turn a deployment configuration error into a misleading login loop.
  // Fail closed while avoiding disclosure of the configured secret values.
  if (
    typeof accessSecret !== "string" ||
    accessSecret.length < 16 ||
    typeof refreshSecret !== "string" ||
    refreshSecret.length < 16
  ) {
    return new NextResponse(
      "Authentication is temporarily unavailable. Please contact support.",
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  }

  const session = getVerifiedSessionFromCookies(request.cookies, {
    accessSecret,
    refreshSecret,
  });

  if (!session) {
    return preventCaching(
      NextResponse.redirect(
        createLoginRedirectUrl(request.url, policy.loginPath)
      )
    );
  }

  if (!policy.allowedRoles.includes(session.role)) {
    return preventCaching(
      NextResponse.redirect(new URL("/forbidden", request.url))
    );
  }

  return preventCaching(NextResponse.next());
}
