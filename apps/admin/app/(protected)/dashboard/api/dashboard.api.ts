import { queryOptions } from "@tanstack/react-query";
import { httpClient } from "@/lib/http";
import type {
  DashboardMetrics,
  DirectoryKind,
  DirectoryPage,
  Period,
} from "./types";

const base = "/platform-admin/dashboard";

/** Keeps period-specific metrics independent of the latest directory entries. */
export function dashboardMetrics(period: Period) {
  return queryOptions({
    queryKey: ["admin", "dashboard", "metrics", period],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<DashboardMetrics>(base + "/metrics", {
          params: { period },
          signal,
        })
      ).data,
    meta: { handlesError: true },
  });
}

export function directoryPage(kind: DirectoryKind, page: number) {
  return queryOptions({
    queryKey: ["admin", "directory", kind, page],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<DirectoryPage>(base + "/" + kind, {
          params: { page },
          signal,
        })
      ).data,
    meta: { handlesError: true },
  });
}
