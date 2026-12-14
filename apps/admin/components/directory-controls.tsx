import { useRef, type ComponentProps } from "react";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  FilterHorizontalIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Badge } from "@orbit/ui/components/badge";
import { Button } from "@orbit/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@orbit/ui/components/dropdown-menu";
import { Skeleton } from "@orbit/ui/components/skeleton";
import { Input } from "@orbit/ui/components/input";
import { Separator } from "@orbit/ui/components/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@orbit/ui/components/tooltip";
/** Gives keyboard and pointer users the same label for an icon action. */
function IconButton({
  icon,
  label,
  ...props
}: ComponentProps<typeof Button> & { icon: IconSvgElement; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" size="icon" aria-label={label} {...props}>
          <HugeiconsIcon icon={icon} aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Displays a checkbox menu with a count of the selected options. */
export function FilterMenu<T extends string | boolean>({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5">
          {label}
          {selected.length > 0 && (
            <Badge
              variant="secondary"
              className="h-5 min-w-5 rounded-full px-1.5 text-[10px]"
            >
              {selected.length}
              <span className="sr-only"> selected</span>
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel>Filter by {label.toLowerCase()}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map(({ value, label: optionLabel }) => (
          <DropdownMenuCheckboxItem
            key={optionLabel}
            checked={selected.includes(value)}
            onCheckedChange={() => onToggle(value)}
          >
            {optionLabel}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Provides the directory search field, filter controls, and reset action. */
export function DirectoryToolbar({
  noun,
  search,
  onSearch,
  onClear,
  filtered,
  children,
}: {
  noun: "user" | "workspace";
  search: string;
  onSearch: (value: string) => void;
  onClear: () => void;
  filtered: boolean;
  children: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const hasFilters = Boolean(search.trim()) || filtered;
  return (
    <div
      role="search"
      aria-label={`Search and filter ${noun}s`}
      className="flex min-w-0 flex-wrap items-center gap-2"
    >
      <div className="relative w-full sm:max-w-sm">
        <HugeiconsIcon
          icon={Search01Icon}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={input}
          type="search"
          value={search}
          onChange={(event) => onSearch(event.currentTarget.value)}
          placeholder={`Search ${noun}s...`}
          aria-label={`Search ${noun}s`}
          autoComplete="off"
          className="px-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <IconButton
            label={`Clear ${noun} search`}
            icon={Cancel01Icon}
            variant="ghost"
            size="icon-xs"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            onClick={() => {
              onSearch("");
              input.current?.focus();
            }}
          />
        )}
      </div>
      <Separator
        orientation="vertical"
        className="hidden shrink-0 data-vertical:h-7 sm:block"
      />
      <HugeiconsIcon
        icon={FilterHorizontalIcon}
        aria-hidden="true"
        className="hidden size-4 text-muted-foreground sm:block"
      />
      {children}
      {hasFilters && (
        <IconButton
          label={`Clear ${noun} filters`}
          icon={Cancel01Icon}
          variant="ghost"
          onClick={() => {
            onClear();
            input.current?.focus();
          }}
        />
      )}
    </div>
  );
}

/** Keeps the first, current, and last pages visible for large directories. */
function getPageItems(
  page: number,
  totalPages: number,
): (number | "before" | "after")[] {
  if (totalPages <= 5)
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  if (page <= 3) return [1, 2, 3, "after", totalPages];
  if (page >= totalPages - 2)
    return [1, "before", totalPages - 2, totalPages - 1, totalPages];
  return [1, "before", page, "after", totalPages];
}

/** Announces the visible result range and navigates the filtered pages. */
export function DirectoryPagination({
  noun,
  page,
  pageSize,
  total,
  onPageChange,
}: {
  noun: "user" | "workspace" | "member";
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (!total) return null;
  const totalPages = Math.ceil(total / pageSize);
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label={
        {
          user: "Users pagination",
          workspace: "Workspaces pagination",
          member: "Members pagination",
        }[noun]
      }
      className="flex shrink-0 flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p
        aria-live="polite"
        aria-atomic="true"
        className="text-center text-xs text-muted-foreground sm:text-left"
      >
        Showing {first}–{last} of {total} {total === 1 ? noun : `${noun}s`} ·
        Page {page} of {totalPages}
      </p>
      <ul className="flex items-center gap-1">
        <li>
          <IconButton
            label="Previous page"
            icon={ArrowLeft01Icon}
            variant="outline"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          />
        </li>
        {getPageItems(page, totalPages).map((item) =>
          typeof item === "number" ? (
            <li key={item}>
              <Button
                type="button"
                size="icon"
                variant={item === page ? "outline" : "ghost"}
                aria-current={item === page ? "page" : undefined}
                aria-label={`Go to page ${item}`}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            </li>
          ) : (
            <li
              key={item}
              aria-hidden="true"
              className="grid size-8 place-items-center"
            >
              …
            </li>
          ),
        )}
        <li>
          <IconButton
            label="Next page"
            icon={ArrowRight01Icon}
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          />
        </li>
      </ul>
    </nav>
  );
}

/** Shows placeholder rows while a directory page loads. */
export function DirectorySkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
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
