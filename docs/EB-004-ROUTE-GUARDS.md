# EB-004 — Route Guards

## Protected route policy

| Route | Allowed role(s) | Login route |
| --- | --- | --- |
| `/account` and descendants | `Customer` | `/login` |
| `/admin` and descendants | `StoreOwner`, `OrdersAdmin` | `/admin/login` |
| `/admin/users` and descendants | `StoreOwner` only | `/admin/login` |

`/admin/login` remains public. Unknown roles are denied by the route policy.

The customer and staff login pages await the request `searchParams` inside a child component under `Suspense`, which is required by the project's Next.js 16 `cacheComponents` configuration.

Protected-route pass-through and redirect responses use `private, no-store` caching so personalized decisions are not shared by an intermediary cache.

## Authentication flow

1. The login forms call the existing Express endpoints using the shared API client:
   - `POST /auth/login`
   - `GET /auth/me`
   - `POST /auth/refresh`
   - `POST /auth/logout`
2. The backend sets `HttpOnly` `accessToken` and `refreshToken` cookies. The browser never reads token values from JavaScript.
3. The frontend API adapter sends credentialed requests and refreshes an expired access token through `/auth/refresh`.

4. Next.js 16 `proxy.js` verifies the signed HS256 token for an early route decision and sends unauthenticated users to the audience-specific login page with a `returnUrl`.

5. The portal shell checks the current role returned by `/auth/me`; a session whose database role no longer matches the requested audience is redirected to `/forbidden`.

6. The login form accepts only same-origin relative return URLs and verifies that the signed-in role is allowed for the requested destination.

7. The backend remains the authoritative security boundary. It must continue to verify the JWT, load the current active user and role, and enforce `requireRole` on every protected API operation.
The Proxy check is an optimistic routing layer. Do not use it as the only protection for records, server actions, or API data. A user may have a recently issued role claim until the access token expires; backend authorization must still reject revoked or changed permissions.

The current backend logout endpoint clears the browser cookies but does not persist a refresh-token revocation record. Server-side refresh-token revocation is a separate backend hardening item and is not claimed as part of EB-004.

## Local development

Copy `frontend/.env.example` to `frontend/.env.local`. The frontend must have:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
JWT_ACCESS_SECRET=dev-access-secret-change-in-prod-123456
JWT_REFRESH_SECRET=dev-refresh-secret-change-in-prod-123456
```

The JWT secret values must match the backend values exactly. The backend defaults to these development-only values when not overridden. Do not use them in production.

The backend defaults `CORS_ORIGIN` to `http://localhost:3000`. Local cookies use host-only scope and do not need `COOKIE_DOMAIN`.

## Production deployment

The frontend Proxy must receive the authentication cookies. For separate frontend and API subdomains, configure a shared parent cookie domain on the backend, for example:

```dotenv
COOKIE_DOMAIN=.lurnexa.com
COOKIE_SECURE=true
COOKIE_SAME_SITE=lax
CORS_ORIGIN=https://shop.lurnexa.com
```

Both backend JWT secrets must match the frontend's server-only secrets exactly. Use strong, independently generated values and HTTPS. Do not commit real secrets or put JWT secrets in `NEXT_PUBLIC_*` variables.

If the frontend and API are hosted on unrelated registrable domains, a host-only API cookie will not be sent to the frontend Proxy. Use a same-site deployment/reverse proxy or redesign authentication as a same-origin backend-for-frontend before production.

## Validation

The EB-004 CI workflow runs:

- Vitest route policy, signed-token, Proxy and API-adapter tests
- Existing Node API/auth tests
- Frontend ESLint and Next.js production build
- Targeted backend ESLint and the auth cookie/JWT utility Jest suite

This repository is JavaScript-only and does not currently define a separate TypeScript `tsc --noEmit` type-check command. The production build validates the Next.js application compilation. Do not report a standalone TypeScript check as completed unless one is introduced separately.
