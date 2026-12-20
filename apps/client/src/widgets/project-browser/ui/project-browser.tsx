'use client'

import { useCallback, useMemo } from 'react'

import {
  AlertCircle,
  FolderKanban,
  Grid2X2,
  List,
  Search,
  X,
} from 'lucide-react'

import { useSearchParams } from 'next/navigation'

import type { OnChangeFn, SortingState } from '@tanstack/react-table'

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
} from '@/shared/ui/input-group'

import { ToggleGroup, ToggleGroupItem } from '@/shared/ui/toggle-group'

import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'

import { ScrollArea, ScrollBar } from '@/shared/ui/scroll-area'

import { Separator } from '@/shared/ui/separator'

import { Spinner } from '@/shared/ui/spinner'

import { Button } from '@/shared/ui/button'
import { Badge } from '@/shared/ui/badge'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'

import { useProjectsQuery } from '@/entities/project/queries/use-projects.query'

import {
  ProjectPriority,
  ProjectStage,
  ProjectStatus,
  ProjectType,
} from '@/entities/project/model/project.types'

import { useProjectFilters } from '@/features/project-filters/lib/use-project-filters'

import { ProjectFilters } from '@/features/project-filters/ui/project-filters'

import type { ProjectFilterOption } from '@/features/project-filters/model/project-filter.types'

import { isProjectSortField } from '@/features/project-filters/model/project-filter.types'

import type { ProjectViewMode } from '../model/project-view.types'

import { ProjectBoard } from './project-board'

import { ProjectList } from './project-list'

import { ResultsPagination } from '@/shared/ui/results-pagination'

import { ProjectSkeleton } from './project-skeleton'
import { CreateProjectDialog } from '@/features/create-project'
import { formatEnumLabel } from '@/shared/lib/format-enum-label'

interface ProjectBrowserProps {
  readonly workspaceSlug: string
}

const buildOptions = <T extends string>(
  values: readonly T[]
): ProjectFilterOption<T>[] => {
  return values.map((value) => ({
    value,
    label: formatEnumLabel(value),
  }))
}

const PROJECT_TYPE_OPTIONS = buildOptions(Object.values(ProjectType))

const PROJECT_STAGE_OPTIONS = buildOptions(Object.values(ProjectStage))

const PROJECT_PRIORITY_OPTIONS = buildOptions(Object.values(ProjectPriority))

const PROJECT_STATUS_OPTIONS = buildOptions(Object.values(ProjectStatus))

const toggleValue = (values: readonly string[], value: string): string[] => {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value]
}

/** Browses workspace projects in a paginated table or status board using URL-backed filters. */
export const ProjectBrowser = ({ workspaceSlug }: ProjectBrowserProps) => {
  const searchParams = useSearchParams()

  const { params, search, setSearch, isPending, updateParams, clearFilters } =
    useProjectFilters()

  const { data, isLoading, isFetching, isError, refetch } =
    useProjectsQuery(params)

  const view: ProjectViewMode =
    searchParams.get('view') === 'board' ? 'board' : 'list'

  const projects = data?.projects ?? []

  const pagination = data?.pagination

  const sorting: SortingState = useMemo(
    () =>
      params.sortField
        ? [
            {
              id: params.sortField,
              desc: params.sortOrder === 'desc',
            },
          ]
        : [],
    [params.sortField, params.sortOrder]
  )

  const handleViewChange = (value: string) => {
    if (value !== 'list' && value !== 'board') {
      return
    }

    updateParams(
      {
        view: value,
      },
      {
        resetPage: false,
      }
    )
  }

  const handlePageChange = (page: number) => {
    updateParams(
      {
        page: String(page),
      },
      {
        resetPage: false,
      }
    )
  }

  const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
    (updater) => {
      const nextSorting =
        typeof updater === 'function' ? updater(sorting) : updater

      const nextSort = nextSorting[0]

      if (!nextSort) {
        updateParams({
          sortField: null,
          sortOrder: null,
        })

        return
      }

      if (!isProjectSortField(nextSort.id)) {
        return
      }

      updateParams({
        sortField: nextSort.id,
        sortOrder: nextSort.desc ? 'desc' : 'asc',
      })
    },
    [sorting, updateParams]
  )

  const hasFilters = Boolean(
    params.search ||
    params.types?.length ||
    params.stages?.length ||
    params.statuses?.length ||
    params.priorities?.length ||
    params.leadId ||
    params.startDateFrom ||
    params.startDateTo ||
    params.targetEndDateFrom ||
    params.targetEndDateTo
  )
  const firstIndex =
    pagination && projects.length
      ? (pagination.page - 1) * pagination.limit + 1
      : 0
  return (
    <section
      aria-labelledby="projects-heading"
      className="mx-auto flex h-full min-h-0 min-w-0 w-full max-w-[1600px] flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1
            id="projects-heading"
            className="text-xl font-semibold tracking-tight"
          >
            All projects
          </h1>
          {pagination && !isError && (
            <Badge
              variant="secondary"
              aria-label={pagination.total + ' projects'}
              className="rounded-full px-2 tabular-nums font-normal"
            >
              {pagination.total}
            </Badge>
          )}
        </div>
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={handleViewChange}
          variant="outline"
          spacing={0}
          aria-label="Project view"
          className="shrink-0"
        >
          <ToggleGroupItem
            value="list"
            aria-label="List view"
            className="size-8 cursor-pointer"
          >
            <List className="size-4" aria-hidden="true" />
          </ToggleGroupItem>

          <ToggleGroupItem
            value="board"
            aria-label="Board view"
            className="size-8 cursor-pointer"
          >
            <Grid2X2 className="size-4" aria-hidden="true" />
          </ToggleGroupItem>
        </ToggleGroup>
      </header>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="search"
          aria-label="Search and filter projects"
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
        >
          <InputGroup className="w-full sm:max-w-sm">
            <InputGroupAddon>
              <Search className="size-4" aria-hidden="true" />
            </InputGroupAddon>

            <InputGroupInput
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              autoComplete="off"
            />
            {search && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="button"
                  size="icon-xs"
                  aria-label="Clear project search"
                  onClick={() => setSearch('')}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>

          <Separator
            orientation="vertical"
            className="my-auto hidden h-7 shrink-0 sm:block"
          />

          <ProjectFilters
            types={params.types ?? []}
            stages={params.stages ?? []}
            priorities={params.priorities ?? []}
            statuses={params.statuses ?? []}
            typeOptions={PROJECT_TYPE_OPTIONS}
            stageOptions={PROJECT_STAGE_OPTIONS}
            priorityOptions={PROJECT_PRIORITY_OPTIONS}
            statusOptions={PROJECT_STATUS_OPTIONS}
            onToggleType={(value) =>
              updateParams({
                types: toggleValue(params.types ?? [], value),
              })
            }
            onToggleStage={(value) =>
              updateParams({
                stages: toggleValue(params.stages ?? [], value),
              })
            }
            onTogglePriority={(value) =>
              updateParams({
                priorities: toggleValue(params.priorities ?? [], value),
              })
            }
            onToggleStatus={(value) =>
              updateParams({
                statuses: toggleValue(params.statuses ?? [], value),
              })
            }
            onClear={clearFilters}
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {(isPending || isFetching) && (
            <span role="status">
              <Spinner aria-hidden="true" className="size-3.5" />
              <span className="sr-only">Updating projects</span>
            </span>
          )}
          <CreateProjectDialog />
        </div>
      </div>
      {isLoading ? (
        <ProjectSkeleton />
      ) : isError ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Could not load projects</AlertTitle>
          <AlertDescription>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : projects.length ? (
        <>
          <section
            aria-label={view === 'board' ? 'Projects board' : 'Projects list'}
            aria-busy={isFetching}
            className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg border"
          >
            <ScrollArea className="h-full w-full">
              {view === 'board' ? (
                <ProjectBoard
                  projects={projects}
                  workspaceSlug={workspaceSlug}
                />
              ) : (
                <ProjectList
                  projects={projects}
                  workspaceSlug={workspaceSlug}
                  sorting={sorting}
                  onSortingChange={handleSortingChange}
                />
              )}
              {view === 'board' && <ScrollBar orientation="horizontal" />}
            </ScrollArea>
          </section>
          {pagination && (
            <ResultsPagination
              noun="projects"
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              firstIndex={firstIndex}
              lastIndex={firstIndex + projects.length - 1}
              onPageChange={handlePageChange}
            />
          )}
        </>
      ) : (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderKanban aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {pagination && pagination.page > 1
                ? 'No projects on this page'
                : hasFilters
                  ? 'No projects match your filters'
                  : 'No projects yet'}
            </EmptyTitle>
            <EmptyDescription>
              {pagination && pagination.page > 1
                ? 'Return to the first page to see the current results.'
                : hasFilters
                  ? 'Try changing your search or filters.'
                  : 'Projects created in this workspace will appear here.'}
            </EmptyDescription>
          </EmptyHeader>
          {pagination && pagination.page > 1 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(1)}
            >
              First page
            </Button>
          ) : (
            hasFilters && (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )
          )}
        </Empty>
      )}
    </section>
  )
}
