import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_TOKEN_LENGTH = 8192;

function decodeJsonSegment(segment) {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) {
    return null;
  }

  try {
    const value = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

/**
 * Verifies the backend's HS256 JWT without trusting decoded, unsigned claims.
 * This is an optimistic routing check only; backend endpoints remain the
 * authorization boundary and must continue to enforce roles themselves.
 */
export function verifySignedAuthToken(
  token,
  secret,
  { tokenType = "access", now = Date.now() } = {}
) {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    typeof secret !== "string" ||
    secret.length < 16
  ) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) {
    return null;
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!/^[A-Za-z0-9_-]{43}$/.test(encodedSignature)) {
    return null;
  }
  const header = decodeJsonSegment(encodedHeader);
  const payload = decodeJsonSegment(encodedPayload);

  if (
    !header ||
    header.alg !== "HS256" ||
    (header.typ !== undefined && header.typ !== "JWT") ||
    !payload
  ) {
    return null;
  }

  let actualSignature;
  try {
    actualSignature = Buffer.from(encodedSignature, "base64url");
  } catch {
    return null;
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest();

  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  const nowSeconds = Math.floor(now / 1000);
  if (!Number.isFinite(payload.exp) || payload.exp <= nowSeconds) {
    return null;
  }

  if (
    payload.nbf !== undefined &&
    (!Number.isFinite(payload.nbf) || payload.nbf > nowSeconds)
  ) {
    return null;
  }

  const validSubject =
    (typeof payload.sub === "string" && payload.sub.trim().length > 0) ||
    (typeof payload.sub === "number" &&
      Number.isSafeInteger(payload.sub) &&
      payload.sub > 0);

  if (!validSubject || typeof payload.role !== "string" || !payload.role.trim()) {
    return null;
  }

  if (tokenType === "refresh" && payload.tokenType !== "refresh") {
    return null;
  }

  if (tokenType === "access" && payload.tokenType !== undefined) {
    return null;
  }

  return Object.freeze({
    sub: String(payload.sub),
    role: payload.role,
    exp: payload.exp,
  });
}

export function getVerifiedSessionFromCookies(
  cookies,
  {
    accessSecret = process.env.JWT_ACCESS_SECRET,
    refreshSecret = process.env.JWT_REFRESH_SECRET,
    now = Date.now(),
  } = {}
) {
  const accessToken = cookies?.get?.("accessToken")?.value;
  const refreshToken = cookies?.get?.("refreshToken")?.value;

  const accessSession = verifySignedAuthToken(accessToken, accessSecret, {
    tokenType: "access",
    now,
  });

  if (accessSession) {
    return accessSession;
  }

  // An unexpired refresh token can bridge the short access-token expiry window.
  // The AuthProvider's /auth/me request then refreshes the cookies with the API.
  return verifySignedAuthToken(refreshToken, refreshSecret, {
    tokenType: "refresh",
    now,
  });
}
