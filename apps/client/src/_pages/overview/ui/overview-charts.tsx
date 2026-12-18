'use client'

import type {
  OverviewDays,
  WorkspaceOverview,
} from '@/entities/workspace/api/get-workspace-overview.api'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/shared/ui/toggle-group'

const openStatuses = [
  { key: 'backlog', label: 'Backlog', color: 'bg-slate-400' },
  { key: 'todo', label: 'To do', color: 'bg-blue-500' },
  { key: 'in_progress', label: 'In progress', color: 'bg-amber-500' },
  { key: 'in_review', label: 'In review', color: 'bg-violet-500' },
] as const

const dateFormat = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const ranges = [7, 30, 90] as const

interface StoryChartsProps {
  activity: WorkspaceOverview['activity']
  statusCounts: WorkspaceOverview['statusCounts']
  days: OverviewDays
  onDaysChange: (days: OverviewDays) => void
}

/** Plots both daily counts on a shared scale, with a table for exact values. */
function ActivityPlot({ activity }: Pick<StoryChartsProps, 'activity'>) {
  const max = Math.max(
    1,
    ...activity.map((day) => Math.max(day.created, day.completed))
  )
  const x = (index: number) =>
    28 + (index * 560) / Math.max(1, activity.length - 1)
  const y = (count: number) => 142 - (count * 128) / max
  const points = (series: 'created' | 'completed') =>
    activity.map((day, index) => [x(index), y(day[series])].join(',')).join(' ')
  return (
    <figure>
      <svg
        viewBox="0 0 600 148"
        className="w-full"
        role="img"
        aria-label="Daily created and completed stories. Exact counts are available below."
      >
        {[0, max].map((value) => (
          <g key={value}>
            <line
              x1="28"
              x2="588"
              y1={y(value)}
              y2={y(value)}
              className="stroke-border"
            />
            <text
              x="24"
              y={y(value)}
              textAnchor="end"
              className="fill-muted-foreground text-xs"
            >
              {value}
            </text>
          </g>
        ))}
        <polyline
          points={points('created')}
          fill="none"
          className="stroke-blue-500"
          strokeWidth="2"
        />
        <polyline
          points={points('completed')}
          fill="none"
          className="stroke-emerald-500"
          strokeWidth="2"
          strokeDasharray="5 3"
        />
      </svg>
      <figcaption className="flex justify-between text-xs text-muted-foreground">
        <span>{dateFormat.format(new Date(activity[0].date))}</span>
        <span>
          {dateFormat.format(new Date(activity[activity.length - 1].date))}
        </span>
      </figcaption>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer">Daily counts</summary>
        <div className="mt-2 max-h-48 overflow-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">Story activity by UTC date</caption>
            <thead>
              <tr>
                <th>Date (UTC)</th>
                <th>Created</th>
                <th>Completed</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((day) => (
                <tr key={day.date}>
                  <th scope="row">{day.date}</th>
                  <td>{day.created}</td>
                  <td>{day.completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
/** Plots daily story activity and shows the current distribution of open work. */
export function OverviewStoryCharts({
  activity,
  statusCounts,
  days,
  onDaysChange,
}: StoryChartsProps) {
  const open = openStatuses.reduce((sum, { key }) => sum + statusCounts[key], 0)
  const hasActivity = activity.some(
    ({ created, completed }) => created || completed
  )

  return (
    <section
      aria-label="Story insights"
      className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
    >
      <Card className="min-w-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>
            <h2>Story activity</h2>
          </CardTitle>
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            spacing={0}
            aria-label="Story activity date range"
            value={String(days)}
            onValueChange={(value) => {
              const next = ranges.find((range) => String(range) === value)
              if (next) onDaysChange(next)
            }}
          >
            {ranges.map((range) => (
              <ToggleGroupItem
                key={range}
                value={String(range)}
                aria-label={`Last ${range} days`}
              >
                {range}d
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </CardHeader>
        <CardContent className="min-w-0">
          {hasActivity ? (
            <>
              <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-4 border-t-2 border-blue-500"
                  />
                  Created ·{' '}
                  {activity.reduce((sum, day) => sum + day.created, 0)}
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-4 border-t-2 border-dashed border-emerald-500"
                  />
                  Completed ·{' '}
                  {activity.reduce((sum, day) => sum + day.completed, 0)}
                </span>
              </div>
              <ActivityPlot activity={activity} />
            </>
          ) : (
            <p
              className="grid min-h-48 place-items-center text-center text-sm text-muted-foreground"
              role="status"
            >
              No stories were created or completed in the last {days} days.
            </p>
          )}
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            <h2>Open stories by status</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-4">
            {openStatuses.map(({ key, label, color }) => (
              <div
                key={key}
                className="grid grid-cols-[1fr_auto] items-center gap-1.5"
              >
                <dt className="text-sm">{label}</dt>
                <dd className="text-sm font-medium tabular-nums">
                  {statusCounts[key]}
                </dd>
                <div
                  aria-hidden="true"
                  className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className={`h-full rounded-full ${color}`}
                    style={{
                      width: `${open ? (100 * statusCounts[key]) / open : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </section>
  )
}
