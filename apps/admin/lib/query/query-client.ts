import { showRequestError } from "@/error";
import { endAdminSession } from "@/lib/http/http.client";
import { ApiError } from "@orbit/http-client";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (error instanceof ApiError && error.statusCode === 401)
        endAdminSession();
      else if (!query.meta?.handlesError) showRequestError(error);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _result, mutation) => {
      if (mutation.meta?.handlesError) return;
      if (error instanceof ApiError && error.statusCode === 401)
        endAdminSession();
      else showRequestError(error);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      gcTime: 10 * 60_000,
      retry: (attempt, error) =>
        attempt < 2 &&
        error instanceof ApiError &&
        (error.type === "NETWORK" || error.type === "TIMEOUT"),
    },
    mutations: { retry: false },
  },
});
