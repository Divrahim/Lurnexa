import { ApiError } from "./errors.js";

const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

/**
 * Validates and normalizes an API base URL (supports http(s) URLs and root-relative paths).
 */
function validateAndNormalizeBaseUrl(rawUrl) {
  const normalized = rawUrl.replace(/\/+$/, "");

  if (normalized.startsWith("/")) {
    return normalized;
  }

  if (ABSOLUTE_URL_PATTERN.test(normalized)) {
    try {
      new URL(normalized);
      return normalized;
    } catch (error) {
      throw new ApiError(`Invalid API base URL configured: "${rawUrl}".`, {
        status: null,
        code: "CONFIG_ERROR",
        cause: error,
      });
    }
  }

  throw new ApiError(
    `Invalid API base URL configured: "${rawUrl}". Expected an http(s) URL or root-relative path.`,
    {
      status: null,
      code: "CONFIG_ERROR",
    }
  );
}

/**
 * Resolves the API base URL from Next.js environment variables.
 * Uses `API_URL` on the server when provided, falling back to `NEXT_PUBLIC_API_URL`.
 */
export function getApiBaseUrl(overrideBaseUrl) {
  if (overrideBaseUrl !== undefined) {
    if (typeof overrideBaseUrl !== "string" || !overrideBaseUrl.trim()) {
      throw new ApiError("API base URL override must be a non-empty string.", {
        status: null,
        code: "CONFIG_ERROR",
      });
    }
    return validateAndNormalizeBaseUrl(overrideBaseUrl.trim());
  }

  const isServer = typeof window === "undefined";
  const serverBaseUrl =
    isServer && typeof process !== "undefined" && process.env
      ? process.env.API_URL
      : undefined;
  const publicBaseUrl =
    typeof process !== "undefined" && process.env
      ? process.env.NEXT_PUBLIC_API_URL
      : undefined;

  const rawBaseUrl =
    (typeof serverBaseUrl === "string" && serverBaseUrl.trim()) ||
    (typeof publicBaseUrl === "string" && publicBaseUrl.trim()) ||
    "";

  if (!rawBaseUrl) {
    throw new ApiError(
      "API base URL is not configured. Set NEXT_PUBLIC_API_URL in your environment.",
      {
        status: null,
        code: "CONFIG_ERROR",
      }
    );
  }

  return validateAndNormalizeBaseUrl(rawBaseUrl);
}

/**
 * Serializes query parameters while omitting null and undefined values.
 */
export function serializeQueryParams(params) {
  if (!params) {
    return "";
  }

  if (typeof params !== "object" || Array.isArray(params)) {
    throw new ApiError("Query parameters must be a plain object.", {
      status: null,
      code: "CONFIG_ERROR",
    });
  }

  const searchParams = new URLSearchParams();

  for (const [key, rawValue] of Object.entries(params)) {
    if (rawValue === undefined || rawValue === null) {
      continue;
    }

    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        if (item !== undefined && item !== null) {
          searchParams.append(key, String(item));
        }
      }
      continue;
    }

    searchParams.append(key, String(rawValue));
  }

  return searchParams.toString();
}

/**
 * Builds the full request URL from a path, optional query parameters, and base URL.
 */
export function buildUrl(path, params, overrideBaseUrl) {
  if (typeof path !== "string" || !path.trim()) {
    throw new ApiError("Request path must be a non-empty string.", {
      status: null,
      code: "CONFIG_ERROR",
    });
  }

  const trimmedPath = path.trim();
  const baseTarget = ABSOLUTE_URL_PATTERN.test(trimmedPath)
    ? trimmedPath
    : `${getApiBaseUrl(overrideBaseUrl)}${trimmedPath.startsWith("/") ? trimmedPath : `/${trimmedPath}`}`;

  const queryString = serializeQueryParams(params);
  if (!queryString) {
    return baseTarget;
  }

  const separator = baseTarget.includes("?") ? "&" : "?";
  return `${baseTarget}${separator}${queryString}`;
}
