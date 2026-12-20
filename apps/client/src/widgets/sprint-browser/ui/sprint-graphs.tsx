'use client'

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { type Sprint, useSprintSummaryQuery } from '@/entities/sprint'
import { Button } from '@/shared/ui/button'
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/shared/ui/chart'
import { Skeleton } from '@/shared/ui/skeleton'

const series = {
  scope: { label: 'Scope', color: 'var(--muted-foreground)' },
  target: { label: 'Target', color: 'var(--chart-1)' },
  started: { label: 'Started', color: 'var(--chart-4)' },
  completed: { label: 'Completed', color: 'var(--chart-2)' },
} satisfies ChartConfig
const lines = ['scope', 'target', 'started', 'completed'] as const
const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const formatDay = (value: string) => dateFormat.format(new Date(value))

interface SprintGraphsProps {
  workspaceId: string
  teamId: string
  sprint: Sprint
  compact?: boolean
}

export function SprintGraphs({
  workspaceId,
  teamId,
  sprint,
  compact = false,
}: SprintGraphsProps) {
  const query = useSprintSummaryQuery(
    workspaceId,
    teamId,
    sprint.id,
    sprint.status === 'active'
  )
  if (query.isPending)
    return (
      <Skeleton aria-label="Loading sprint progress" className="h-32 w-full" />
    )
  if (query.isError)
    return (
      <div role="alert" className="text-sm text-muted-foreground">
        Sprint progress could not be loaded.{' '}
        <Button
          variant="link"
          size="sm"
          className="relative z-20"
          onClick={() => void query.refetch()}
        >
          Retry
        </Button>
      </div>
    )
  const { progress, outcome, live } = query.data
  const totals = outcome ?? live
  const summary = totals
    ? `${totals.completed.items} of ${totals.scope.items} work items completed`
    : ''
  if (!progress?.days.length || progress.source === 'outcome')
    return (
      <div className="space-y-1 text-sm">
        <h3>{outcome ? 'Final progress' : 'Sprint progress'}</h3>
        <p className="text-muted-foreground">
          {summary || 'Progress will appear when the sprint starts.'}
        </p>
      </div>
    )
  return (
    <figure
      aria-label={`Progress for ${sprint.name}`}
      className="min-w-0 space-y-2"
    >
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Sprint progress ·{' '}
          {progress.unit === 'points' ? 'points' : 'work items'}
        </span>
        <span>{summary}</span>
      </figcaption>
      <ChartContainer
        config={series}
        className={compact ? 'h-36 w-full' : 'h-48 w-full'}
      >
        <LineChart
          data={progress.days}
          accessibilityLayer={!compact}
          tabIndex={compact ? -1 : 0}
          margin={{ top: 5, right: 10, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDay}
            tickLine={false}
            axisLine={false}
            minTickGap={32}
            height={24}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={30}
          />
          {!compact && (
            <ChartTooltip
              labelFormatter={(label) => formatDay(String(label))}
            />
          )}
          {lines.map((key) => (
            <Line
              key={key}
              dataKey={key}
              name={series[key].label}
              stroke={`var(--color-${key})`}
              type={key === 'target' ? 'linear' : 'stepAfter'}
              strokeDasharray={key === 'target' ? '4 4' : undefined}
              strokeWidth={key === 'completed' ? 2.5 : 1.5}
              dot={progress.days.length === 1 ? { r: 3 } : false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ChartContainer>
      <ul
        aria-label="Graph legend"
        className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      >
        {lines.map((key) => (
          <li key={key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-3 border-t-2"
              style={{
                borderColor: series[key].color,
                borderStyle: key === 'target' ? 'dashed' : 'solid',
              }}
            />
            {series[key].label}
          </li>
        ))}
      </ul>
    </figure>
  )
}
