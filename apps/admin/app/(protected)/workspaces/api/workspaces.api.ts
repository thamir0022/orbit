import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { httpClient } from "@/lib/http";

export type WorkspaceStatus = "active" | "suspended";

export interface DirectoryWorkspace {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  status: WorkspaceStatus;
  createdAt: string;
}

/** Workspace metadata visible to a platform administrator. */
export interface WorkspaceDetails extends DirectoryWorkspace {
  ownerId: string;
  planId: string;
  subscriptionId?: string;
  trialEndsAt?: string;
  updatedAt?: string;
  companySize?: string;
  companyType?: string;
  settings: {
    defaultPointsPerMemberPerDay: number;
    defaultHoursPerDay: number;
    defaultWorkingDaysPerWeek: number;
    defaultWorkingDaysPerSprint: number;
    logoUrl?: string;
    primaryColor?: string;
  };
  contactInfo: {
    phone?: string;
    email?: string;
    website?: string;
    linkedin?: string;
    twitter?: string;
    github?: string;
  };
  location: {
    country?: string;
    state?: string;
    city?: string;
    addressLine1?: string;
    addressLine2?: string;
    postalCode?: string;
  };
  verification: { status: string; method?: string; verifiedAt?: string };
}

export type WorkspaceChanges = Partial<
  Pick<WorkspaceDetails, "name" | "status">
>;

interface WorkspaceMember {
  userId: string;
  name: string;
  email?: string;
  status: WorkspaceStatus;
  joinedAt?: string;
}

/** Fetches one workspace by its permanent directory ID. */
export function workspaceDetailsQuery(id: string) {
  return queryOptions({
    queryKey: ["admin", "workspaces", id],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<WorkspaceDetails>(
          `/platform-admin/workspaces/${encodeURIComponent(id)}`,
          { signal },
        )
      ).data,
    meta: { handlesError: true },
  });
}

/** Reads a bounded page of the selected workspace's memberships. */
export function workspaceMembersQuery(id: string, page: number) {
  return queryOptions({
    queryKey: ["admin", "workspace-members", id, page],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<{
          items: WorkspaceMember[];
          total: number;
          page: number;
          pageSize: number;
        }>(`/platform-admin/workspaces/${encodeURIComponent(id)}/members`, {
          params: { page },
          signal,
        })
      ).data,
    meta: { handlesError: true },
  });
}

/** Updates the profile cache and refreshes directories where the workspace appears. */
export function updateWorkspace(id: string) {
  return mutationOptions({
    mutationFn: async (changes: WorkspaceChanges) =>
      (
        await httpClient.patch<WorkspaceDetails>(
          `/platform-admin/workspaces/${encodeURIComponent(id)}`,
          changes,
        )
      ).data,
    onSuccess: (workspace, changes, _result, { client }) => {
      client.setQueryData(workspaceDetailsQuery(id).queryKey, workspace);
      void client.invalidateQueries({
        queryKey: ["admin", "workspaces"],
        predicate: (query) => typeof query.queryKey[2] === "object",
      });
      if (changes.name) {
        void client.invalidateQueries({
          queryKey: ["admin", "directory", "workspaces"],
        });
        void client.invalidateQueries({
          queryKey: ["admin", "dashboard", "metrics"],
        });
      }
    },
    meta: { handlesError: true },
  });
}

interface WorkspacesPage {
  items: DirectoryWorkspace[];
  total: number;
  page: number;
  pageSize: number;
}

interface WorkspacesQuery {
  page: number;
  search?: string;
  status?: WorkspaceStatus;
  sort: "name" | "slug" | "status" | "createdAt";
  order: "asc" | "desc";
}

/** Caches each page by its search, filters, and sort order and cancels superseded requests. */
export function workspacesQuery(params: WorkspacesQuery) {
  return queryOptions({
    queryKey: ["admin", "workspaces", params],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<WorkspacesPage>("/platform-admin/workspaces", {
          params: { ...params },
          signal,
        })
      ).data,
    meta: { handlesError: true },
  });
}
