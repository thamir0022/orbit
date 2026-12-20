'use client'

import Link from 'next/link'
import {
  CircleCheck,
  CircleDashed,
  CirclePlay,
  CircleX,
  Gauge,
} from 'lucide-react'
import { format } from 'date-fns'
import { type Sprint, sprintStatusLabels } from '@/entities/sprint'
import { cn } from '@/shared/lib/utils'
import { SprintGraphs } from './sprint-graphs'

const icons = {
  planned: CircleDashed,
  active: CirclePlay,
  completed: CircleCheck,
  cancelled: CircleX,
}

interface SprintListProps {
  sprints: Sprint[]
  listPath: string
  workspaceId: string
  teamId: string
}

export function SprintList({
  sprints,
  listPath,
  workspaceId,
  teamId,
}: SprintListProps) {
  return (
    <ul aria-label="Sprint timeline" className="divide-y">
      {sprints.map((sprint) => {
        const current = sprint.status === 'active'
        const Icon = icons[sprint.status]
        return (
          <li
            key={sprint.id}
            className={cn(
              'relative grid grid-cols-[3rem_minmax(0,1fr)] hover:bg-muted/40 has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring sm:grid-cols-[5rem_minmax(0,1fr)]',
              current && 'bg-primary/5'
            )}
          >
            <time
              dateTime={sprint.startDate}
              title={format(new Date(sprint.startDate), 'PP')}
              className="border-r px-1 py-5 text-center text-xs text-muted-foreground"
            >
              {format(new Date(sprint.startDate), 'MMM d')}
            </time>
            <div className="min-w-0 space-y-4 px-3 py-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'size-4 shrink-0 text-muted-foreground',
                    current && 'text-primary'
                  )}
                />
                <Link
                  href={`${listPath}/${sprint.number}`}
                  className="min-w-0 break-words outline-none after:absolute after:inset-0 after:z-10"
                >
                  {sprint.name}
                </Link>
                <span
                  className={cn(
                    'text-xs text-muted-foreground',
                    current &&
                      'rounded bg-primary/10 px-1.5 py-0.5 text-primary'
                  )}
                >
                  {current ? 'Current' : sprintStatusLabels[sprint.status]}
                </span>
                <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Gauge aria-hidden="true" className="size-3.5" />
                  {sprint.capacityPercent === null
                    ? 'Capacity unavailable'
                    : `${sprint.capacityPercent}% capacity`}
                </span>
              </div>
              {current && (
                <SprintGraphs
                  workspaceId={workspaceId}
                  teamId={teamId}
                  sprint={sprint}
                  compact
                />
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
