"use client";

import { type ReactNode, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight01Icon, Building02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@orbit/ui/components/avatar";
import { Button } from "@orbit/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@orbit/ui/components/card";
import { SidebarTrigger } from "@orbit/ui/components/sidebar";
import { ScrollArea } from "@orbit/ui/components/scroll-area";
import { directoryPage } from "./api/dashboard.api";
import type { DirectoryKind } from "./api/types";
import { DashboardFeedback } from "./dashboard-feedback";

const date = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const previewRows = 5;

function DirectoryList({
  children,
  title,
  scrollable,
}: {
  children: ReactNode;
  title: string;
  scrollable: boolean;
}) {
  const list = <ul className="divide-y">{children}</ul>;
  if (!scrollable) return list;

  return (
    <ScrollArea
      style={{ height: `calc(${previewRows} * var(--directory-row-height))` }}
      viewportProps={{
        className:
          "scroll-fade-y scroll-fade-3 [&>div]:w-full [&>div]:table-fixed",
        role: "region",
        "aria-label": title + " list",
        tabIndex: 0,
      }}
    >
      {list}
    </ScrollArea>
  );
}

/** The dashboard preview and full directory share the same first page. */
export function Directory({
  kind,
  preview = false,
}: {
  kind: DirectoryKind;
  preview?: boolean;
}) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(directoryPage(kind, page));
  const users = kind === "users";
  const title = preview
    ? "Latest " + kind
    : users
      ? "All users"
      : "All workspaces";
  const Heading = preview ? "h2" : "h1";

  return (
    <section aria-labelledby={kind + "-title"} className="min-w-0">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {!preview && <SidebarTrigger className="md:hidden" />}
            <Heading id={kind + "-title"}>{title}</Heading>
          </CardTitle>
          {preview && (
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href={"/" + kind} aria-label={"View all " + kind}>
                  View all{" "}
                  <HugeiconsIcon icon={ArrowRight01Icon} aria-hidden="true" />
                </Link>
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent
          className={
            preview ? "[--directory-row-height:--spacing(14)]" : undefined
          }
        >
          {error || !data ? (
            <DashboardFeedback label={kind} error={error} retry={refetch} />
          ) : data.items.length ? (
            <DirectoryList
              title={title}
              scrollable={preview && data.items.length > previewRows}
            >
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className={
                    preview
                      ? "flex h-(--directory-row-height) items-center gap-3 pr-3"
                      : "flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  }
                >
                  {users ? (
                    <Avatar aria-hidden="true">
                      {item.avatarUrl && (
                        <AvatarImage src={item.avatarUrl} alt="" />
                      )}
                      <AvatarFallback>
                        {(item.name || item.detail).slice(0, 1)}
                      </AvatarFallback>
                    </Avatar>
                  ) : (
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                      <HugeiconsIcon
                        icon={Building02Icon}
                        size={16}
                        aria-hidden="true"
                      />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" title={item.name}>
                      {item.name || item.detail}
                    </p>
                    <p
                      className="truncate text-xs text-muted-foreground"
                      title={item.detail}
                    >
                      {!users && "Owner · "}
                      {item.detail}
                    </p>
                  </div>
                  <time
                    dateTime={item.createdAt}
                    className="shrink-0 text-xs tabular-nums text-muted-foreground"
                  >
                    <span className="sr-only">
                      {users ? "Joined " : "Created "}
                    </span>
                    {date.format(new Date(item.createdAt))}
                  </time>
                </li>
              ))}
            </DirectoryList>
          ) : (
            <p className="text-sm text-muted-foreground">
              {page === 1 ? "No " + kind + " yet." : "No more " + kind + "."}
            </p>
          )}
          {!preview && (
            <nav
              aria-label={kind + " pagination"}
              className="mt-5 flex items-center justify-end gap-2 border-t pt-4"
            >
              <span
                aria-live="polite"
                className="mr-auto text-sm text-muted-foreground"
              >
                Page {page}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!data?.hasMore || !!error}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
