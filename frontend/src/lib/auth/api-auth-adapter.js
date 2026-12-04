import { createApiClient } from "@/lib/api/client.js";

function toSession(payload, operationName) {
  const user = payload?.data?.user;

  if (
    !payload?.success ||
    !user ||
    typeof user !== "object" ||
    Array.isArray(user) ||
    (typeof user.id !== "string" && typeof user.id !== "number") ||
    typeof user.role !== "string" ||
    !user.role.trim()
  ) {
    throw new Error(`${operationName} did not return a valid authenticated user.`);
  }

  return { user };
}

/**
 * Creates an adapter for the existing Express auth API.
 * The browser never reads either HttpOnly token; fetch sends the cookies.
 */
export function createApiAuthAdapter({ fetchImpl } = {}) {
  const directClient = createApiClient({
    credentials: "include",
    fetchImpl,
    timeoutMs: 10000,
  });

  let refreshInFlight = null;

  async function refreshSessionOnce() {
    if (!refreshInFlight) {
      refreshInFlight = (async () =>
        toSession(
          await directClient.post("/auth/refresh", {}),
          "Session refresh"
        )
      )().finally(() => {
        refreshInFlight = null;
      });
    }

    return refreshInFlight;
  }

  const sessionClient = createApiClient({
    credentials: "include",
    fetchImpl,
    timeoutMs: 10000,
    refreshSession: async () => {
      try {
        await refreshSessionOnce();
        return true;
      } catch {
        return false;
      }
    },
    onRefreshFailure: async () => {
      // The backend clears both HttpOnly cookies on logout.
      try {
        await directClient.post("/auth/logout", {});
      } catch {
        // Preserve the original unauthorized response; cleanup is best effort.
      }
    },
  });

  return Object.freeze({
    async getSession() {
      try {
        return toSession(await sessionClient.get("/auth/me"), "Session lookup");
      } catch (error) {
        if (error?.status === 401) {
          return null;
        }
        throw error;
      }
    },

    async login(credentials) {
      return toSession(
        await directClient.post("/auth/login", credentials),
        "Login"
      );
    },

    async logout() {
      await directClient.post("/auth/logout", {});
    },

    async refreshSession() {
      try {
        return await refreshSessionOnce();
      } catch (error) {
        if (error?.status === 401) {
          try {
            await directClient.post("/auth/logout", {});
          } catch {
            // Keep the unauthenticated state even if cookie cleanup is unavailable.
          }
          return null;
        }
        throw error;
      }
    },
  });
}

export const apiAuthAdapter = createApiAuthAdapter();
