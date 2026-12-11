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
import { Skeleton } from "@orbit/ui/components/skeleton";
import type { UserStatus } from "@/app/store/user.types";
import { usersQuery } from "./api/users.api";
import { UsersPagination, UsersToolbar } from "./users-controls";
import { UsersTable } from "./users-table";

/** Shows placeholder rows while the requested users page loads. */
function UsersSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading users"
      className="divide-y rounded-lg border"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex items-center gap-3 p-3"
        >
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="ml-auto h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Toggles one checkbox while keeping the other selected filter values. */
function toggle<T>(values: T[], value: T) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

/** Browses the admin user directory with server-side search, filters, sorting, and pagination. */
export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ search: "", page: 1 });
  const [statuses, setStatuses] = useState<UserStatus[]>([]);
  const [verified, setVerified] = useState<boolean[]>([]);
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
    usersQuery({
      ...query,
      search: query.search || undefined,
      status: statuses.length === 1 ? statuses[0] : undefined,
      verified: verified.length === 1 ? verified[0] : undefined,
      sort:
        sort?.id === "name" || sort?.id === "email" || sort?.id === "status"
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
    setVerified([]);
    setQuery({ page: 1, search: "" });
  }

  return (
    <section
      aria-labelledby="users-heading"
      className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <header className="flex items-center gap-2">
        <SidebarTrigger className="md:hidden" />
        <h1 id="users-heading" className="text-xl font-semibold">
          All users
        </h1>
        {data && !error && (
          <Badge variant="secondary" aria-label={`${data.total} users`}>
            {data.total}
          </Badge>
        )}
      </header>
      <UsersToolbar
        search={search}
        statuses={statuses}
        verified={verified}
        onSearch={setSearch}
        onToggleStatus={(status) => {
          setStatuses((current) => toggle(current, status));
          changePage(1);
        }}
        onToggleVerified={(value) => {
          setVerified((current) => toggle(current, value));
          changePage(1);
        }}
        onClear={clearFilters}
      />
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Couldn’t load users</AlertTitle>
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
        <UsersSkeleton />
      ) : data.items.length ? (
        <>
          <UsersTable
            users={data.items}
            sorting={sorting}
            onSortingChange={changeSorting}
          />
          <UsersPagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={changePage}
          />
        </>
      ) : (
        <div className="rounded-lg border p-6 text-center">
          <p role="status">
            {query.search || statuses.length || verified.length
              ? "No users match these filters."
              : "No users yet."}
          </p>
          {(query.search || statuses.length > 0 || verified.length > 0) && (
            <Button type="button" variant="link" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
