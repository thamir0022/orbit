'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useSprintStoriesQuery } from '@/entities/sprint/queries/use-sprint.query'
import {
  getStoryStatusLabel,
  getStoryStatusStyle,
} from '@/features/story-list/model/story-presentation'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'

interface SprintStoriesProps {
  workspaceId: string
  teamId: string
  sprintId: string
  storiesPath: string
}

export function SprintStories({
  workspaceId,
  teamId,
  sprintId,
  storiesPath,
}: SprintStoriesProps) {
  const [page, setPage] = useState(1)
  const query = useSprintStoriesQuery(workspaceId, teamId, sprintId, page)
  return (
    <section aria-label="Sprint stories" className="min-w-0">
      <h2 className="border-b px-4 py-3 text-sm sm:px-6">
        Stories
        {query.data && (
          <span className="ml-2 text-xs text-muted-foreground">
            {query.data.total}
          </span>
        )}
      </h2>
      {query.isPending ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          Loading stories…
        </p>
      ) : query.isError ? (
        <div role="alert" className="p-4 text-sm">
          Stories could not be loaded.{' '}
          <Button variant="link" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.data.stories.length === 0 ? (
        <p className="px-4 py-8 text-sm text-muted-foreground sm:px-6">
          No stories in this sprint.
        </p>
      ) : (
        <ul className="divide-y">
          {query.data.stories.map((story) => {
            const content = (
              <>
                <span className="text-xs text-muted-foreground">
                  {story.key}
                </span>
                <span className="min-w-0 break-words">{story.title}</span>
                <span className="col-start-2 flex items-center gap-1.5 text-xs text-muted-foreground sm:col-start-auto">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      getStoryStatusStyle(story.status).indicator
                    )}
                  />
                  {story.deleted
                    ? 'Deleted'
                    : getStoryStatusLabel(story.status)}
                </span>
              </>
            )
            const row =
              'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3 text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-6'
            return (
              <li key={story.id}>
                {story.deleted ? (
                  <div className={row}>{content}</div>
                ) : (
                  <Link
                    href={`${storiesPath}/${encodeURIComponent(story.key)}`}
                    className={cn(
                      row,
                      'hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
                    )}
                  >
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {(page > 1 || query.data?.hasNextPage) && (
        <nav
          aria-label="Story pages"
          className="flex items-center justify-end gap-2 p-4"
        >
          <Button
            size="sm"
            variant="outline"
            disabled={page === 1 || query.isFetching}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">Page {page}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={!query.data?.hasNextPage || query.isFetching}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </section>
  )
}
