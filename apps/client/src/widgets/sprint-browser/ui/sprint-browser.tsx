'use client'

import { useState } from 'react'

import { CircleDot, ListFilter } from 'lucide-react'
import {
  useSprintsQuery,
  sprintStatusLabels,
  type SprintStatus,
} from '@/entities/sprint'
import { CreateSprintDialog } from '@/features/create-sprint'
import { Alert, AlertTitle, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/shared/ui/empty'
import { Skeleton } from '@/shared/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
} from '@/shared/ui/dropdown-menu'
import { cn } from '@/shared/lib/utils'
import { SprintList } from './sprint-list'
import { useTeamRoute } from '@/widgets/team-route'

interface SprintBrowserProps {
  readonly workspaceId: string
  readonly teamId: string
  readonly teamKey: string
}

/** Presents a quiet timeline toolbar and keeps current work within easy reach. */
export function SprintBrowser({
  workspaceId,
  teamId,
  teamKey,
}: SprintBrowserProps) {
  const [status, setStatus] = useState<SprintStatus | 'all'>('all')
  const [page, setPage] = useState(1)
  const route = useTeamRoute()
  const listPath = `/${route.workspaceSlug}/teams/${teamKey}/sprints`
  const list = useSprintsQuery(workspaceId, {
    teamId,
    page,
    limit: 20,
    status: status === 'all' ? undefined : status,
    sortField: 'startDate',
    sortOrder: 'desc',
  })
  const current = useSprintsQuery(workspaceId, {
    teamId,
    page: 1,
    limit: 1,
    status: 'active',
    sortField: 'startDate',
    sortOrder: 'desc',
  })
  const activeSprint = current.data?.sprints[0]

  return (
    <section aria-label="Team sprints" className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 border-b',
          'px-4 py-3 sm:px-8'
        )}
      >
        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-2 rounded-md px-2 text-xs text-muted-foreground"
              >
                <ListFilter aria-hidden="true" className="size-3.5" />
                {status === 'all' ? 'All sprints' : sprintStatusLabels[status]}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Status</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={status}
                onValueChange={(value) => {
                  if (
                    value === 'all' ||
                    value === 'planned' ||
                    value === 'active' ||
                    value === 'completed' ||
                    value === 'cancelled'
                  ) {
                    setStatus(value)
                    setPage(1)
                  }
                }}
              >
                <DropdownMenuRadioItem value="all">
                  All sprints
                </DropdownMenuRadioItem>
                {Object.entries(sprintStatusLabels).map(([value, label]) => (
                  <DropdownMenuRadioItem key={value} value={value}>
                    {label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <span role="status" className="text-xs text-muted-foreground">
            {list.isFetching
              ? 'Updating…'
              : list.data
                ? `${list.data.total} sprints`
                : ''}
          </span>
        </div>
        <CreateSprintDialog
          workspaceId={workspaceId}
          teamId={teamId}
          teamKey={teamKey}
          onCreated={() => {
            if (status !== 'planned') setStatus('all')
            setPage(1)
          }}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3 sm:px-8">
        {current.isError ? (
          <Alert>
            <AlertTitle>Current sprint could not be loaded</AlertTitle>
            <AlertDescription>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void current.refetch()}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : status === 'all' &&
          activeSprint &&
          !list.data?.sprints.some(
            (sprint) => sprint.id === activeSprint.id
          ) ? (
          <SprintList
            workspaceId={workspaceId}
            teamId={teamId}
            sprints={[activeSprint]}
            listPath={listPath}
          />
        ) : null}
        <div className="space-y-4">
          {list.isPending ? (
            <div className="space-y-2" aria-label="Loading sprints">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-14 w-full" />
              ))}
            </div>
          ) : list.isError ? (
            <Alert>
              <AlertTitle>Sprints could not be loaded</AlertTitle>
              <AlertDescription>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void list.refetch()}
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : list.data.sprints.length ? (
            <SprintList
              workspaceId={workspaceId}
              teamId={teamId}
              sprints={list.data.sprints}
              listPath={listPath}
            />
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CircleDot aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>
                  {status === 'all'
                    ? 'No sprints yet'
                    : `No ${sprintStatusLabels[status].toLowerCase()} sprints`}
                </EmptyTitle>
                <EmptyDescription>
                  {status === 'all'
                    ? 'Create your first sprint to plan the team’s next iteration.'
                    : 'Choose another filter to see more sprints.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {(page > 1 || list.data?.hasNextPage) && (
            <div className="flex items-center justify-end gap-3">
              <span className="text-xs text-muted-foreground">Page {page}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1 || list.isFetching}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  !list.data?.hasNextPage || list.isFetching || list.isError
                }
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
