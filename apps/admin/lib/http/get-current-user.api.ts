import type { GetCurrentUserData, User } from "@/app/store/user.types";
import {
  httpClient,
  pendingAdminExchangeKey,
  refreshAdminAccess,
} from "./http.client";

export async function getCurrentUserApi(signal: AbortSignal): Promise<User> {
  const afterSignIn = sessionStorage.getItem(pendingAdminExchangeKey) !== null;
  if (afterSignIn) await refreshAdminAccess();
  const response = await httpClient.get<GetCurrentUserData>(
    "/platform-admin/me",
    {
      signal,
      skipAuthHandling: afterSignIn,
    },
  );
  return response.data.user;
}
