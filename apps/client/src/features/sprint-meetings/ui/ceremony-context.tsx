'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { storyQueryKeys } from '@/entities/story'
import { getStories } from '@/entities/story/api/get-stories.api'
import { getSprintScope } from '@/features/sprint-planning/api/sprint-scope.api'
import { sprintPlanningKey } from '@/features/sprint-planning/api/sprint-planning.api'
import { Button } from '@/shared/ui/button'
import { type Meeting, type TeamScope, teamPath } from '../api/meetings'

/** Lists live completed stories and the saved outcomes of closed sprint assignments. */
function ReviewStories({
  scope,
  sprintId,
}: {
  scope: TeamScope
  sprintId: string
}) {
  const params = {
    workspaceId: scope.workspaceId,
    scope: 'team',
    scopeKey: scope.teamKey,
    sprintId,
    statuses: ['done'],
  } as const
  const current = useInfiniteQuery({
    queryKey: [...storyQueryKeys.list(params), 'infinite'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getStories({ ...params, page: pageParam, signal }),
    getNextPageParam: (page) => (page.hasNextPage ? page.page + 1 : undefined),
  })
  const history = useInfiniteQuery({
    queryKey: [
      ...sprintPlanningKey(scope.workspaceId, scope.teamId),
      'work-items',
      sprintId,
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getSprintScope(scope.teamId, sprintId, pageParam, signal),
    getNextPageParam: (page) => (page.hasNextPage ? page.page + 1 : undefined),
  })
  const completed = new Map<string, { title: string; key: string }>()
  if (!history.error)
    for (const page of history.data?.pages ?? []) {
      for (const assignment of page.assignments) {
        const item = assignment.closedSnapshot
        if (
          assignment.state === 'completed' &&
          item?.type === 'story' &&
          !item.deleted
        )
          completed.set(assignment.workItemId, item)
      }
    }
  if (!current.error)
    for (const page of current.data?.pages ?? []) {
      for (const item of page.items) completed.set(item.id, item)
    }
  const loading = current.isPending || history.isPending
  const more = history.hasNextPage || current.hasNextPage
  return (
    <section className="space-y-2 rounded-xl border p-4">
      <h2 className="font-semibold">Completed stories</h2>
      {loading && <p role="status">Loading sprint stories…</p>}
      {(current.error || history.error) && (
        <p role="status">
          Some sprint stories could not be loaded.{' '}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void current.refetch()
              void history.refetch()
            }}
          >
            Retry
          </Button>
        </p>
      )}
      {completed.size > 0 && (
        <ul className="space-y-1">
          {Array.from(completed, ([id, item]) => (
            <li key={id}>
              <a
                className="underline"
                href={
                  teamPath(scope) + '/stories/' + encodeURIComponent(item.key)
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.key} · {item.title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {!completed.size && !loading && !current.error && !history.error && (
        <p className="text-sm text-muted-foreground">
          {more
            ? 'No completed stories on these pages.'
            : 'No completed stories in this sprint.'}
        </p>
      )}
      {more && (
        <Button
          size="sm"
          variant="outline"
          disabled={current.isFetching || history.isFetching}
          onClick={() => {
            if (current.hasNextPage) void current.fetchNextPage()
            if (history.hasNextPage) void history.fetchNextPage()
          }}
        >
          Load more sprint stories
        </Button>
      )}
    </section>
  )
}

/** Links participants to their authorized Orbit documents without moving them out of the call. */
export function CeremonyContext({
  scope,
  meeting,
}: {
  scope: TeamScope
  meeting: Meeting
}) {
  if (meeting.ceremony === 'review')
    return <ReviewStories scope={scope} sprintId={meeting.sprintId} />
  return (
    <section className="space-y-2 rounded-xl border p-4">
      <h2 className="font-semibold">Retrospective agenda</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>What went well?</li>
        <li>What slowed the team down?</li>
        <li>Choose an improvement and an owner for next sprint.</li>
      </ol>
      <a
        className="underline"
        href={'/' + encodeURIComponent(scope.workspaceSlug) + '/docs'}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open workspace documents
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </section>
  )
}
