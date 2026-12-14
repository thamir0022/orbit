import Link from "next/link";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Building02Icon,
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
import { Badge } from "@orbit/ui/components/badge";
import { Button } from "@orbit/ui/components/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbit/ui/components/table";
import type { DirectoryWorkspace } from "./api/workspaces.api";

const features = tableFeatures({ rowSortingFeature });
const column = createColumnHelper<typeof features, DirectoryWorkspace>();
const date = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Extends the workspace name link across its containing row or card. */
function WorkspaceLink({ workspace }: { workspace: DirectoryWorkspace }) {
  return (
    <Link
      href={`/workspaces/${encodeURIComponent(workspace.id)}`}
      prefetch={false}
      className="flex min-w-0 items-center gap-3 after:absolute after:inset-0 after:z-10 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
        <HugeiconsIcon icon={Building02Icon} size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium" title={workspace.name}>
          {workspace.name}
        </span>
        <span className="block truncate text-xs text-muted-foreground @min-[42rem]/workspaces:hidden">
          {workspace.slug}
        </span>
      </span>
    </Link>
  );
}

/** Displays the same UTC creation date in both directory layouts. */
function CreatedDate({ value }: { value: string }) {
  return <time dateTime={value}>{date.format(new Date(value))}</time>;
}

/** Keeps status labels consistent across the table and mobile cards. */
function WorkspaceStatus({ status }: { status: DirectoryWorkspace["status"] }) {
  return (
    <Badge variant="secondary" className="capitalize">
      {status}
    </Badge>
  );
}

const columns = column.columns([
  column.accessor("name", {
    header: "Name",
    cell: ({ row }) => <WorkspaceLink workspace={row.original} />,
  }),
  column.accessor("slug", {
    header: "Slug",
    cell: ({ getValue }) => (
      <span className="block truncate" title={getValue()}>
        {getValue()}
      </span>
    ),
  }),
  column.accessor("ownerName", {
    header: "Owner",
    enableSorting: false,
    cell: ({ getValue }) => (
      <span className="block truncate" title={getValue()}>
        {getValue()}
      </span>
    ),
  }),
  column.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => <WorkspaceStatus status={getValue()} />,
  }),
  column.accessor("createdAt", {
    header: "Created",
    cell: ({ getValue }) => <CreatedDate value={getValue()} />,
  }),
]);

/** Presents a server-sorted page as a table or a compact list. */
export function WorkspacesTable({
  workspaces,
  sorting,
  onSortingChange,
}: {
  workspaces: DirectoryWorkspace[];
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
}) {
  const table = useTable({
    key: "admin-workspaces",
    features,
    data: workspaces,
    columns,
    getRowId: (workspace) => workspace.id,
    manualSorting: true,
    enableMultiSort: false,
    enableSortingRemoval: false,
    state: { sorting },
    onSortingChange,
  });
  const headers = table.getFlatHeaders();

  /** Labels the button with its next sort direction and shows the current order. */
  function renderSortButton(header: (typeof headers)[number]) {
    const sorted = header.column.getIsSorted();
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="gap-1"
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
    );
  }

  return (
    <div className="@container/workspaces min-w-0 rounded-lg border">
      <div className="hidden @min-[42rem]/workspaces:block">
        <Table className="w-full table-fixed">
          <TableCaption className="sr-only">
            All workspaces. Select a column heading to sort or a row to open a
            workspace.
          </TableCaption>
          <TableHeader className="[&_th>button]:-ml-2">
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              {headers.map((header) => {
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
                    className={header.id === "name" ? "w-1/4" : undefined}
                  >
                    {header.column.getCanSort() ? (
                      renderSortButton(header)
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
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
      <ul
        aria-label="Workspaces"
        className="divide-y @min-[42rem]/workspaces:hidden"
      >
        {workspaces.map((workspace) => (
          <li
            key={workspace.id}
            className="relative space-y-2 p-3 hover:bg-muted/50"
          >
            <WorkspaceLink workspace={workspace} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <WorkspaceStatus status={workspace.status} />
              <span className="max-w-full break-words">
                Owner · {workspace.ownerName}
              </span>
              <span>
                Created <CreatedDate value={workspace.createdAt} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
