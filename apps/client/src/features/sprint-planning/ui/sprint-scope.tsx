'use client'

import Link from 'next/link'
import { type ReactNode } from 'react'
import {
  skipToken,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { storyQueryKeys } from '@/entities/story'
import { getStories } from '@/entities/story/api/get-stories.api'
import { getStoryStatusLabel } from '@/features/story-list/model/story-presentation'
import { Button } from '@/shared/ui/button'
import { changeSprintScope, getSprintScope } from '../api/sprint-scope.api'
import {
  invalidateSprintPlanning,
  sprintPlanningKey,
  type Sprint,
} from '../api/sprint-planning.api'

interface SprintScopeProps {
  workspaceId: string
  teamId: string
  teamKey: string
  workspaceSlug: string
  sprintId: string | null
  sprintStatus: Sprint['status'] | null
  canEditScope: boolean
}

/** Displays a story or historical snapshot with its available scope action. */
function ScopeItem({
  title,
  itemKey,
  status,
  href,
  children,
}: {
  title: string
  itemKey: string
  status: string
  href?: string
  children?: ReactNode
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-3 text-sm">
      <div className="min-w-0">
        {href ? (
          <Link className="break-words font-medium hover:underline" href={href}>
            {title}
          </Link>
        ) : (
          <span className="break-words font-medium">{title}</span>
        )}
        <p className="text-muted-foreground">
          {itemKey} · <span className="capitalize">{status}</span>
        </p>
      </div>
      {children}
    </li>
  )
}

/** Shows each page of team backlog or sprint assignments with retry and load-more controls. */
function ScopeList({
  title,
  loading,
  error,
  empty,
  hasNextPage,
  fetching,
  retry,
  loadMore,
  children,
}: {
  title: string
  loading: boolean
  error: Error | null
  empty: string
  hasNextPage: boolean
  fetching: boolean
  retry: () => void
  loadMore: () => void
  children: ReactNode[]
}) {
  return (
    <section
      aria-label={title}
      className="min-w-0 space-y-3 rounded-xl border p-4"
    >
      <h2 className="text-base font-semibold">{title}</h2>
      {loading && <p role="status">Loading…</p>}
      {error && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
          <Button size="sm" variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
      {children.length ? (
        <ul className="divide-y">{children}</ul>
      ) : (
        !loading &&
        !error && <p className="text-sm text-muted-foreground">{empty}</p>
      )}
      {hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          disabled={fetching}
          onClick={loadMore}
          aria-label={`Load more items in ${title.toLowerCase()}`}
        >
          Load more
        </Button>
      )}
    </section>
  )
}

/** Moves team stories between the backlog and the selected sprint and displays past assignments. */
export function SprintScope({
  workspaceId,
  teamId,
  teamKey,
  workspaceSlug,
  sprintId,
  sprintStatus,
  canEditScope,
}: SprintScopeProps) {
  const client = useQueryClient()
  const params = {
    workspaceId,
    scope: 'team' as const,
    scopeKey: teamKey,
    backlogOnly: true,
    limit: 20,
  }
  const backlog = useInfiniteQuery({
    queryKey: [...storyQueryKeys.list(params), 'infinite'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getStories({ ...params, page: pageParam, signal }),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  })
  const scope = useInfiniteQuery({
    queryKey: [
      ...sprintPlanningKey(workspaceId, teamId),
      'work-items',
      sprintId,
    ],
    initialPageParam: 1,
    queryFn: sprintId
      ? ({ pageParam, signal }) =>
          getSprintScope(teamId, sprintId, pageParam, signal)
      : skipToken,
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  })
  const update = useMutation({
    mutationFn: (input: {
      id: string
      sprintId: string
      action: 'assign' | 'remove'
    }) => changeSprintScope(teamId, input.sprintId, input.id, input.action),
    meta: { handlesError: true },
    onSuccess: () => invalidateSprintPlanning(client, workspaceId, teamId),
  })
  const editable =
    canEditScope && (sprintStatus === 'planned' || sprintStatus === 'active')
  const storyBase = `/${encodeURIComponent(workspaceSlug)}/teams/${encodeURIComponent(teamKey)}/stories/`
  return (
    <div className="space-y-3">
      {update.error && (
        <p role="alert" className="text-sm text-destructive">
          {update.error.message}
        </p>
      )}
      <p role="status" className="sr-only">
        {update.isSuccess &&
          (update.variables.action === 'assign'
            ? 'Story added to sprint.'
            : 'Item removed from sprint.')}
      </p>
      <div
        className={
          sprintId ? 'grid items-start gap-4 xl:grid-cols-2' : undefined
        }
      >
        <ScopeList
          title="Team backlog"
          loading={backlog.isPending}
          error={backlog.error}
          empty="No open stories are waiting for a sprint."
          hasNextPage={backlog.hasNextPage}
          fetching={backlog.isFetching}
          retry={() => void backlog.refetch()}
          loadMore={() => void backlog.fetchNextPage()}
        >
          {backlog.data?.pages
            .flatMap((page) => page.items)
            .map((story) => (
              <ScopeItem
                key={story.id}
                title={story.title}
                itemKey={story.key}
                status={getStoryStatusLabel(story.status)}
                href={storyBase + encodeURIComponent(story.key)}
              >
                {editable && sprintId && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={update.isPending}
                    aria-label={`Add ${story.key} to sprint`}
                    onClick={() =>
                      update.mutate({
                        id: story.id,
                        sprintId,
                        action: 'assign',
                      })
                    }
                  >
                    Add
                  </Button>
                )}
              </ScopeItem>
            )) ?? []}
        </ScopeList>
        {sprintId && (
          <ScopeList
            title="Sprint assignments"
            loading={scope.isPending}
            error={scope.error}
            empty="This sprint has no assignments yet."
            hasNextPage={scope.hasNextPage}
            fetching={scope.isFetching}
            retry={() => void scope.refetch()}
            loadMore={() => void scope.fetchNextPage()}
          >
            {scope.data?.pages
              .flatMap((page) => page.assignments)
              .map((assignment) => {
                const item =
                  assignment.closedSnapshot ?? assignment.assignedSnapshot
                return (
                  <ScopeItem
                    key={assignment.id}
                    title={item.title}
                    itemKey={item.key}
                    status={assignment.state.replace('_', ' ')}
                    href={
                      assignment.current &&
                      !item.deleted &&
                      item.type === 'story'
                        ? storyBase + encodeURIComponent(item.key)
                        : undefined
                    }
                  >
                    {editable && assignment.current && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={update.isPending}
                        aria-label={`Remove ${item.key} from sprint`}
                        onClick={() =>
                          update.mutate({
                            id: assignment.workItemId,
                            sprintId,
                            action: 'remove',
                          })
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </ScopeItem>
                )
              }) ?? []}
          </ScopeList>
        )}
      </div>
    </div>
  )
}
