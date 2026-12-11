import { ApiError, createHttpClient } from "@orbit/http-client";
import { useUserStore } from "@/app/store/user.store";

// Only the pending exchange is recorded here. Both tokens stay in HttpOnly cookies.
export const pendingAdminExchangeKey = "orbit.admin.pendingExchange";
let refresh: Promise<boolean> | undefined;

export const httpClient = createHttpClient({
  baseURL: process.env.NEXT_PUBLIC_BASE_URL!,
  onUnauthorized: refreshAdminAccess,
});

export function endAdminSession() {
  sessionStorage.removeItem(pendingAdminExchangeKey);
  useUserStore.getState().actions.clearUser();
  if (window.location.pathname !== "/sign-in")
    window.location.replace("/sign-in");
}

/** Shares one cookie exchange between bootstrap and concurrent unauthorized requests. */
export function refreshAdminAccess(): Promise<boolean> {
  refresh ??= httpClient
    .post("/auth/refresh", {}, { skipAuthHandling: true })
    .then(() => {
      sessionStorage.removeItem(pendingAdminExchangeKey);
      return true;
    })
    .catch((error: unknown) => {
      if (
        error instanceof ApiError &&
        (error.statusCode === 401 || error.statusCode === 403)
      ) {
        endAdminSession();
      }
      throw error;
    })
    .finally(() => {
      refresh = undefined;
    });
  return refresh;
}
