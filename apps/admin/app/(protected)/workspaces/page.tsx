"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { OnChangeFn, SortingState } from "@tanstack/react-table";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@orbit/ui/components/alert";
import { Badge } from "@orbit/ui/components/badge";
import { Button } from "@orbit/ui/components/button";
import { SidebarTrigger } from "@orbit/ui/components/sidebar";
import type { WorkspaceStatus } from "./api/workspaces.api";
import { workspacesQuery } from "./api/workspaces.api";
import {
  DirectorySkeleton,
  DirectoryPagination,
  DirectoryToolbar,
  FilterMenu,
} from "@/components/directory-controls";

import { WorkspacesTable } from "./workspaces-table";

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
] as const;

/** Toggles one checkbox while keeping the other selected filter values. */
function toggle<T>(values: T[], value: T) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

/** Browses the admin workspace directory with server-side search, filters, sorting, and pagination. */
export default function WorkspacesPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ search: "", page: 1 });
  const [statuses, setStatuses] = useState<WorkspaceStatus[]>([]);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);

  useEffect(() => {
    const term = search.trim();
    if (term === query.search) return;
    const timer = window.setTimeout(
      () => setQuery({ search: term, page: 1 }),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [search, query.search]);

  const sort = sorting[0];
  const { data, error, isFetching, refetch } = useQuery(
    workspacesQuery({
      ...query,
      search: query.search || undefined,
      status: statuses.length === 1 ? statuses[0] : undefined,
      sort:
        sort?.id === "name" || sort?.id === "slug" || sort?.id === "status"
          ? sort.id
          : "createdAt",
      order: sort?.desc ? "desc" : "asc",
    }),
  );

  /** Changes page without resetting the applied search. */
  function changePage(page: number) {
    setQuery((current) => ({ ...current, page }));
  }
  /** Returns to the first page whenever the server sort changes. */
  const changeSorting: OnChangeFn<SortingState> = (update) => {
    setSorting(update);
    changePage(1);
  };
  /** Clears the applied search and all filter checkboxes together. */
  function clearFilters() {
    setSearch("");
    setStatuses([]);
    setQuery({ page: 1, search: "" });
  }

  return (
    <section
      aria-labelledby="workspaces-heading"
      className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <header className="flex items-center gap-2">
        <SidebarTrigger className="md:hidden" />
        <h1 id="workspaces-heading" className="text-xl font-semibold">
          All workspaces
        </h1>
        {data && !error && (
          <Badge variant="secondary" aria-label={`${data.total} workspaces`}>
            {data.total}
          </Badge>
        )}
      </header>
      <DirectoryToolbar
        noun="workspace"
        search={search}
        onSearch={setSearch}
        onClear={clearFilters}
        filtered={statuses.length > 0}
      >
        <FilterMenu
          label="Status"
          options={statusOptions}
          selected={statuses}
          onToggle={(status) => {
            setStatuses((current) => toggle(current, status));
            changePage(1);
          }}
        />
      </DirectoryToolbar>
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Couldn’t load workspaces</AlertTitle>
          <AlertDescription>
            <p>{error.message}</p>
            <Button
              size="sm"
              variant="outline"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <DirectorySkeleton label="Loading workspaces" />
      ) : data.items.length ? (
        <>
          <WorkspacesTable
            workspaces={data.items}
            sorting={sorting}
            onSortingChange={changeSorting}
          />
          <DirectoryPagination
            noun="workspace"
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={changePage}
          />
        </>
      ) : (
        <div className="rounded-lg border p-6 text-center">
          <p role="status">
            {query.search || statuses.length
              ? "No workspaces match these filters."
              : "No workspaces yet."}
          </p>
          {(query.search || statuses.length > 0) && (
            <Button type="button" variant="link" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
