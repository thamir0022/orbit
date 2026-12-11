const day = 86_400_000
export const periods = [
  'this-month',
  'last-month',
  'last-90-days',
  '3-months',
  '6-months',
  '1-year',
  '2-years',
  '3-years',
  '4-years',
  '5-years',
  'all-time',
] as const
export type DashboardPeriod = (typeof periods)[number]
const monthCounts = {
  'this-month': 1,
  '3-months': 3,
  '6-months': 6,
  '1-year': 12,
  '2-years': 24,
  '3-years': 36,
  '4-years': 48,
  '5-years': 60,
}
export interface DateRange {
  start: Date
  end: Date
}
export interface DateCount {
  _id: string
  count: number
}

type BucketStep = 1 | 7 | 'month'
type ReportingWindow = {
  current: DateRange
  previous: DateRange
  step: BucketStep
}

/** Uses UTC and exclusive end times so partial periods compare like for like. */
export function dashboardPeriods(
  period: DashboardPeriod,
  now: Date,
  firstActivity = now
): ReportingWindow {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  )
  const month = (offset: number) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1))
  if (period === 'all-time') {
    const start = new Date(
      Date.UTC(firstActivity.getUTCFullYear(), firstActivity.getUTCMonth(), 1)
    )
    return {
      current: { start, end: now },
      previous: { start, end: start },
      step: 'month',
    }
  }
  if (period === 'last-90-days') {
    return {
      current: { start: new Date(today - 89 * day), end: now },
      previous: {
        start: new Date(today - 179 * day),
        end: new Date(now.getTime() - 90 * day),
      },
      step: 7,
    }
  }
  if (period === 'last-month') {
    return {
      current: { start: month(-1), end: month(0) },
      previous: { start: month(-2), end: month(-1) },
      step: 1,
    }
  }
  const months = monthCounts[period]
  const start = month(1 - months)
  const elapsedInMonth = now.getTime() - month(0).getTime()
  return {
    current: { start, end: now },
    previous: {
      start: month(1 - 2 * months),
      end: new Date(
        Math.min(start.getTime(), month(-months).getTime() + elapsedInMonth)
      ),
    },
    step: months === 1 ? 1 : months === 3 ? 7 : 'month',
  }
}

/** Zero-fills monthly aggregates or combines daily aggregates into day/week buckets. */
export function bucketCounts(
  range: DateRange,
  rows: DateCount[],
  step: BucketStep
) {
  const counts = new Map(rows.map((row) => [row._id, row.count]))
  const buckets: { date: string; count: number }[] = []
  if (step === 'month') {
    const cursor = new Date(range.start)
    while (cursor < range.end) {
      const date = cursor.toISOString().slice(0, 10)
      buckets.push({ date, count: counts.get(date) ?? 0 })
      cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    }
    return buckets
  }
  for (
    let time = range.start.getTime(), i = 0;
    time < range.end.getTime();
    time += day, i++
  ) {
    const date = new Date(time).toISOString().slice(0, 10)
    if (i % step === 0) buckets.push({ date, count: 0 })
    buckets[buckets.length - 1].count += counts.get(date) ?? 0
  }
  return buckets
}
