import { useMutation, useQueryClient } from "@tanstack/react-query";
import { pendingAdminExchangeKey } from "@/lib/http/http.client";
import { useUserActions } from "@/app/store/user.store";
import { signInApi } from "./sign-in.api";

/** Submits credentials and lets the sign-in form present the error inline. */
export function useSignInMutation() {
  const queryClient = useQueryClient();
  const { clearUser } = useUserActions();
  return useMutation({
    mutationFn: signInApi,
    onSuccess: () => {
      sessionStorage.setItem(pendingAdminExchangeKey, "1");
      queryClient.removeQueries();
      clearUser();
    },
    meta: { handlesError: true },
    gcTime: 0,
    networkMode: "always",
  });
}
