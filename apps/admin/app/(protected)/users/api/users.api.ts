import { queryOptions } from "@tanstack/react-query";
import type { UserStatus } from "@/app/store/user.types";
import { httpClient } from "@/lib/http";

export interface DirectoryUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
}

interface UsersPage {
  items: DirectoryUser[];
  total: number;
  page: number;
  pageSize: number;
}

interface UsersQuery {
  page: number;
  search?: string;
  status?: string;
  verified?: boolean;
  sort: "name" | "email" | "status" | "createdAt";
  order: "asc" | "desc";
}

/** Caches each page by its search, filters, and sort order and cancels superseded requests. */
export function usersQuery(params: UsersQuery) {
  return queryOptions({
    queryKey: ["admin", "users", params],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<UsersPage>("/platform-admin/users", {
          params: { ...params },
          signal,
        })
      ).data,
    meta: { handlesError: true },
  });
}
