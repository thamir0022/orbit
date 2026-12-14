import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { User, UserStatus } from "@/app/store/user.types";
import { endAdminSession, httpClient } from "@/lib/http/http.client";

export interface DirectoryUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
}

/** Profile, security status, and preferences returned by the admin detail endpoint. */
export interface AdminUserDetails
  extends
    DirectoryUser,
    Pick<
      User,
      "locale" | "timezone" | "preferences" | "mfaEnabled" | "authProvider"
    > {
  firstName?: string;
  lastName?: string;
  updatedAt?: string;
  lastLoginAt?: string;
  hasPassword: boolean;
  passwordUpdatedAt?: string;
  loginAttempts: number;
  lockedUntil?: string;
}

/** Fetches the selected account independently of the directory and signed-in admin. */
export function userDetailsQuery(id: string) {
  return queryOptions({
    queryKey: ["admin", "users", id],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<AdminUserDetails>(
          `/platform-admin/users/${encodeURIComponent(id)}`,
          { signal },
        )
      ).data,
    meta: { handlesError: true },
  });
}

interface UsersPage {
  items: DirectoryUser[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProfileChanges {
  firstName?: string;
  lastName?: string;
  displayName?: string;
  status?: "active" | "suspended";
}

export interface UserSession {
  id: string;
  isCurrent: boolean;
  device: {
    type: string;
    browser?: string;
    browserVersion?: string;
    operatingSystem?: string;
  };
  ipAddress?: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

/** Patches only edited fields and refreshes the cached views that display them. */
export function updateUserProfile(id: string, isSelf: boolean) {
  return mutationOptions({
    mutationFn: async (changes: ProfileChanges) =>
      (
        await httpClient.patch<AdminUserDetails>(
          `/platform-admin/users/${encodeURIComponent(id)}`,
          changes,
        )
      ).data,
    onSuccess: (user, changes, _result, { client }) => {
      client.setQueryData(userDetailsQuery(id).queryKey, user);
      void client.invalidateQueries({
        queryKey: ["admin", "users"],
        predicate: (query) => query.queryKey[2] !== id,
      });
      if (changes.displayName) {
        void client.invalidateQueries({ queryKey: ["admin", "directory"] });
        void client.invalidateQueries({ queryKey: ["admin", "workspaces"] });
        void client.invalidateQueries({
          queryKey: ["admin", "workspace-members"],
        });
        void client.invalidateQueries({
          queryKey: ["admin", "dashboard", "metrics"],
        });
      }
      if (changes.status)
        void client.invalidateQueries({
          queryKey: ["admin", "user-sessions", id],
        });
      if (isSelf)
        void client.invalidateQueries({ queryKey: ["admin", "current-user"] });
    },
    meta: { handlesError: true },
  });
}

/** Fetches current signed-in devices when the sessions panel is opened. */
export function userSessionsQuery(id: string) {
  return queryOptions({
    queryKey: ["admin", "user-sessions", id],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<UserSession[]>(
          `/platform-admin/users/${encodeURIComponent(id)}/sessions`,
          { signal },
        )
      ).data,
    staleTime: 0,
    meta: { handlesError: true },
  });
}

/** Revokes the selected devices and immediately reflects the server's sign-out result. */
export function revokeUserSessions(id: string) {
  const { queryKey } = userSessionsQuery(id);
  return mutationOptions({
    mutationFn: async (selection: { publicId: string } | "all") => {
      const path = `/platform-admin/users/${encodeURIComponent(id)}/sessions`;
      return (
        await httpClient.delete<{ currentSessionRevoked: boolean }>(
          selection === "all"
            ? path
            : `${path}/${encodeURIComponent(selection.publicId)}`,
        )
      ).data;
    },
    networkMode: "always",
    onSuccess: async (
      { currentSessionRevoked },
      selection,
      _result,
      { client },
    ) => {
      if (currentSessionRevoked) {
        client.clear();
        endAdminSession();
        return;
      }
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, (sessions) =>
        selection === "all"
          ? []
          : sessions?.filter((session) => session.id !== selection.publicId),
      );
      void client.invalidateQueries({ queryKey });
    },
    onError: (_error, _selection, _result, { client }) => {
      void client.invalidateQueries({ queryKey });
    },
    meta: { handlesError: true },
  });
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
