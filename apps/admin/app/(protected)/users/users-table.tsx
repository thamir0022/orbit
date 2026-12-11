import Link from "next/link";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type OnChangeFn,
  type SortingState,
} from "@tanstack/react-table";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@orbit/ui/components/avatar";
import { Button } from "@orbit/ui/components/button";
import { Badge } from "@orbit/ui/components/badge";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbit/ui/components/table";
import type { DirectoryUser } from "./api/users.api";

const features = tableFeatures({ rowSortingFeature });
const column = createColumnHelper<typeof features, DirectoryUser>();
const date = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Makes the whole containing row or mobile card a keyboard-accessible Next.js link. */
function UserLink({ user }: { user: DirectoryUser }) {
  return (
    <Link
      href={`/users/${encodeURIComponent(user.id)}`}
      prefetch={false}
      className="flex min-w-0 items-center gap-3 after:absolute after:inset-0 after:z-10 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
    >
      <Avatar aria-hidden="true">
        <AvatarImage src={user.avatarUrl} alt="" />
        <AvatarFallback>
          {(user.name || user.email).charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0">
        <span className="block truncate font-medium">
          {user.name || user.email}
        </span>
        <span className="block truncate text-xs text-muted-foreground @min-[42rem]/users:hidden">
          {user.email}
        </span>
      </span>
    </Link>
  );
}

/** Formats the registration date consistently in both layouts. */
function JoinedDate({ value }: { value: string }) {
  return <time dateTime={value}>{date.format(new Date(value))}</time>;
}

const columns = column.columns([
  column.accessor("name", {
    header: "Name",
    cell: ({ row }) => <UserLink user={row.original} />,
  }),
  column.accessor("email", {
    header: "Email",
    cell: ({ getValue }) => (
      <span className="block truncate" title={getValue()}>
        {getValue()}
      </span>
    ),
  }),
  column.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => (
      <Badge variant="secondary" className="capitalize">
        {getValue()}
      </Badge>
    ),
  }),
  column.accessor("emailVerified", {
    header: "Email verification",
    enableSorting: false,
    cell: ({ getValue }) => (getValue() ? "Verified" : "Unverified"),
  }),
  column.accessor("createdAt", {
    header: "Joined",
    cell: ({ getValue }) => <JoinedDate value={getValue()} />,
  }),
]);

/** Renders the server-sorted users as a semantic table and a compact list on mobile. */
export function UsersTable({
  users,
  sorting,
  onSortingChange,
}: {
  users: DirectoryUser[];
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
}) {
  const table = useTable({
    key: "admin-users",
    features,
    data: users,
    columns,
    getRowId: (user) => user.id,
    manualSorting: true,
    enableMultiSort: false,
    enableSortingRemoval: false,
    state: { sorting },
    onSortingChange,
  });
  return (
    <div className="@container/users min-w-0 rounded-lg border">
      <div className="hidden @min-[42rem]/users:block">
        <Table className="w-full table-fixed">
          <TableCaption className="sr-only">
            All users. Sort by selecting a column heading. Open a user by
            selecting their row.
          </TableCaption>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow
                key={group.id}
                className="bg-muted/30 hover:bg-muted/30"
              >
                {group.headers.map((header) => {
                  const sortable = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                      className={header.id === "email" ? "w-1/4" : undefined}
                    >
                      {sortable ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="-ml-2 gap-1"
                          aria-label={`Sort ${header.column.columnDef.header} ${header.column.getNextSortingOrder() === "desc" ? "descending" : "ascending"}`}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          <table.FlexRender header={header} />
                          <HugeiconsIcon
                            icon={
                              sorted === "asc"
                                ? ArrowUp01Icon
                                : sorted === "desc"
                                  ? ArrowDown01Icon
                                  : UnfoldMoreIcon
                            }
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} className="relative">
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className="py-3">
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul aria-label="Users" className="divide-y @min-[42rem]/users:hidden">
        {users.map((user) => (
          <li
            key={user.id}
            className="relative space-y-2 p-3 hover:bg-muted/50"
          >
            <UserLink user={user} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <Badge variant="secondary" className="capitalize">
                {user.status}
              </Badge>
              <span>
                {user.emailVerified ? "Verified email" : "Unverified email"}
              </span>
              <span>
                Joined <JoinedDate value={user.createdAt} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
