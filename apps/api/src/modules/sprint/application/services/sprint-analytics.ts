import type {
  SprintMetrics,
  SprintOutcome,
  SprintProgress,
} from '../../domain/interfaces/sprint-snapshot.interface'

type CapacitySample = Pick<SprintOutcome, 'scope' | 'completed'>

export function capacityPercent(
  scope: SprintMetrics | null,
  history: CapacitySample[]
) {
  if (!scope || !history.length) return null
  const unit =
    scope.unestimatedItems || history.some((row) => row.scope.unestimatedItems)
      ? 'items'
      : 'points'
  const total = history.reduce((sum, row) => sum + row.completed[unit], 0)
  return total > 0
    ? Math.round((scope[unit] * 100 * history.length) / total)
    : null
}

export interface ProgressEpisode {
  addedAt: Date
  removedAt: Date | null
  points: number | null
  startedAt?: Date | null
  completedAt?: Date | null
}

const dayLength = 86_400_000
const dayOf = (date: Date) => Math.floor(date.getTime() / dayLength)
const dateOf = (day: number) =>
  new Date(day * dayLength).toISOString().slice(0, 10)

export function recordedProgress(
  sprint: {
    startDate: Date
    endDate: Date
    startedAt?: Date | null
    commitment: SprintMetrics | null
  },
  episodes: ProgressEpisode[],
  asOf: Date,
  closing = false
): SprintProgress {
  const today = dayOf(asOf)
  const start = Math.min(
    dayOf(sprint.startDate),
    dayOf(sprint.startedAt ?? sprint.startDate),
    closing ? today : Infinity
  )
  const deadline = dayOf(sprint.endDate)
  const end = closing ? today : Math.max(deadline, today)
  const relevant = episodes.filter(
    (row) => !row.removedAt || dayOf(row.removedAt) > start
  )
  const unit =
    sprint.commitment?.unestimatedItems ||
    relevant.some((row) => row.points === null)
      ? 'items'
      : 'points'
  const events = new Map<
    number,
    { scope: number; started: number; completed: number }
  >()
  const dates = new Set([
    start,
    end,
    Math.max(start, Math.min(end, today)),
    Math.max(start, Math.min(end, deadline)),
  ])
  // Keep very long timeboxes bounded while preserving every recorded change.
  const step = Math.max(1, Math.ceil((end - start) / 365))
  for (let day = start; day <= end; day += step) dates.add(day)
  function change(
    day: number,
    field: 'scope' | 'started' | 'completed',
    value: number
  ) {
    if (day > today || day > end) return
    day = Math.max(day, start)
    const delta = events.get(day) ?? { scope: 0, started: 0, completed: 0 }
    delta[field] += value
    events.set(day, delta)
    dates.add(day)
  }
  let currentScope = 0
  for (const row of relevant) {
    const value = unit === 'points' ? (row.points ?? 0) : 1
    const added = dayOf(row.addedAt)
    const removed = row.removedAt ? dayOf(row.removedAt) : Infinity
    if (added <= today && removed > today) currentScope += value
    function interval(field: 'scope' | 'started' | 'completed', from: number) {
      if (from >= removed) return
      change(from, field, value)
      change(removed, field, -value)
    }
    interval('scope', added)
    if (row.startedAt)
      interval('started', Math.max(added, dayOf(row.startedAt)))
    if (row.completedAt)
      interval('completed', Math.max(added, dayOf(row.completedAt)))
  }
  const baseline = sprint.commitment?.[unit] ?? currentScope
  const observed = { scope: 0, started: 0, completed: 0 }
  return {
    unit,
    source: 'recorded',
    days: [...dates]
      .sort((a, b) => a - b)
      .map((day) => {
        const delta = events.get(day)
        if (delta) {
          observed.scope += delta.scope
          observed.started += delta.started
          observed.completed += delta.completed
        }
        const fraction =
          deadline <= start
            ? 1
            : Math.min(1, (day - start) / (deadline - start))
        return {
          date: dateOf(day),
          scope: day <= today ? observed.scope : null,
          started: day <= today ? observed.started : null,
          completed: day <= today ? observed.completed : null,
          target: Math.round(baseline * fraction * 100) / 100,
        }
      }),
  }
}

export function closedProgress(
  outcome: (CapacitySample & Pick<SprintOutcome, 'progress'>) | null,
  closedAt: Date | null
): SprintProgress | null {
  if (outcome?.progress) return outcome.progress
  if (!outcome || !closedAt) return null
  const unit = outcome.scope.unestimatedItems ? 'items' : 'points'
  return {
    unit,
    source: 'outcome',
    days: [
      {
        date: dateOf(dayOf(closedAt)),
        scope: outcome.scope[unit],
        completed: outcome.completed[unit],
        started: null,
        target: null,
      },
    ],
  }
}
