import { dashboardPeriods, bucketCounts } from './dashboard-metrics'

describe('dashboard metrics', () => {
  const now = new Date('2024-03-31T12:30:00Z')

  it('caps the previous month-to-date at the end of leap February', () => {
    const { current, previous } = dashboardPeriods('this-month', now)
    expect(current.start.toISOString()).toBe('2024-03-01T00:00:00.000Z')
    expect(current.end).toEqual(now)
    expect(previous.start.toISOString()).toBe('2024-02-01T00:00:00.000Z')
    expect(previous.end).toEqual(current.start)
  })

  it('compares the same elapsed time on the first day of a new year', () => {
    const { previous } = dashboardPeriods(
      'this-month',
      new Date('2025-01-01T12:30:00Z')
    )
    expect(previous.end.toISOString()).toBe('2024-12-01T12:30:00.000Z')
  })

  it('keeps both complete calendar months when their lengths differ', () => {
    const { current, previous } = dashboardPeriods('last-month', now)
    expect(bucketCounts(current, [], 1)).toHaveLength(29)
    expect(bucketCounts(previous, [], 1)).toHaveLength(31)
  })

  it('keeps empty weeks and counts the partial final week in a 90-day window', () => {
    const { current, previous, step } = dashboardPeriods('last-90-days', now)
    expect(current.start.toISOString()).toBe('2024-01-02T00:00:00.000Z')
    expect(previous.start.toISOString()).toBe('2023-10-04T00:00:00.000Z')
    const buckets = bucketCounts(
      current,
      [
        { _id: '2024-01-03', count: 2 },
        { _id: '2024-01-07', count: 4 },
        { _id: '2024-03-31', count: 1 },
      ],
      step
    )
    expect(buckets).toHaveLength(13)
    expect(buckets[0].count).toBe(6)
    expect(buckets[1].count).toBe(0)
    expect(buckets.at(-1)?.count).toBe(1)
  })

  it('covers three calendar months in weeks across the new year', () => {
    const { current, previous, step } = dashboardPeriods(
      '3-months',
      new Date('2024-02-29T12:30:00Z')
    )
    expect(current.start.toISOString()).toBe('2023-12-01T00:00:00.000Z')
    expect(previous.start.toISOString()).toBe('2023-09-01T00:00:00.000Z')
    expect(previous.end.toISOString()).toBe('2023-11-29T12:30:00.000Z')
    expect(bucketCounts(current, [], step).at(-1)?.date).toBe('2024-02-23')
  })

  it.each([
    ['6-months', 6, '2023-10-01'],
    ['1-year', 12, '2023-04-01'],
    ['2-years', 24, '2022-04-01'],
    ['3-years', 36, '2021-04-01'],
    ['4-years', 48, '2020-04-01'],
    ['5-years', 60, '2019-04-01'],
  ] as const)('fills every calendar month for %s', (period, months, start) => {
    const range = dashboardPeriods(period, now)
    const buckets = bucketCounts(
      range.current,
      [{ _id: '2024-02-01', count: 4 }],
      range.step
    )
    expect(buckets).toHaveLength(months)
    expect(buckets[0]).toEqual({ date: start, count: 0 })
    expect(buckets.slice(-2)).toEqual([
      { date: '2024-02-01', count: 4 },
      { date: '2024-03-01', count: 0 },
    ])
  })

  it('includes the earliest recorded month for all time without a prior series', () => {
    const range = dashboardPeriods(
      'all-time',
      now,
      new Date('2011-12-17T00:00:00Z')
    )
    expect(range.current.start.toISOString()).toBe('2011-12-01T00:00:00.000Z')
    expect(bucketCounts(range.previous, [], range.step)).toEqual([])
  })

  it('returns a zero for the current month when there has been no activity', () => {
    const range = dashboardPeriods('all-time', now)
    expect(bucketCounts(range.current, [], range.step)).toEqual([
      { date: '2024-03-01', count: 0 },
    ])
  })
})
