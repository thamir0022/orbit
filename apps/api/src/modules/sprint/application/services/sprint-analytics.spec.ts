import {
  capacityPercent,
  closedProgress,
  recordedProgress,
} from './sprint-analytics'

const at = (day: number) => new Date(Date.UTC(2026, 10, day, 12))
const metrics = (items: number, points: number, unestimatedItems = 0) => ({
  items,
  points,
  unestimatedItems,
  byType: {},
})
const previous = (items: number, points: number, unestimatedItems = 0) => ({
  scope: metrics(items, points, unestimatedItems),
  completed: metrics(items, points),
})

describe('sprint capacity', () => {
  it('compares fully estimated work against mean completed points', () => {
    expect(
      capacityPercent(metrics(3, 12), [previous(3, 10), previous(1, 6)])
    ).toBe(150)
  })
  it('uses item counts across all samples when any scope lacks estimates', () => {
    expect(capacityPercent(metrics(3, 12), [previous(2, 10, 1)])).toBe(150)
    expect(capacityPercent(metrics(3, 8, 1), [previous(2, 10)])).toBe(150)
  })
  it('has no percentage without measured throughput', () => {
    expect(capacityPercent(metrics(3, 12), [])).toBeNull()
    expect(capacityPercent(metrics(3, 12), [previous(0, 0)])).toBeNull()
  })
})

describe('sprint progress', () => {
  const range = { startDate: at(1), endDate: at(5), commitment: metrics(1, 3) }
  const episode = {
    addedAt: at(1),
    removedAt: null,
    points: 3,
    startedAt: at(2),
    completedAt: at(3),
  }
  it('clips work to recorded assignment intervals and stops actuals at today', () => {
    const graph = recordedProgress(
      range,
      [
        episode,
        {
          ...episode,
          points: 2,
          addedAt: at(2),
          removedAt: at(3),
          completedAt: null,
        },
      ],
      at(4)
    )
    expect(graph.unit).toBe('points')
    expect(
      graph.days.map(({ scope, started, completed, target }) => [
        scope,
        started,
        completed,
        target,
      ])
    ).toEqual([
      [3, 0, 0, 0],
      [5, 5, 0, 0.75],
      [3, 3, 3, 1.5],
      [3, 3, 3, 2.25],
      [null, null, null, 3],
    ])
  })
  it('revises completion after reopening and counts unestimated items', () => {
    const graph = recordedProgress(
      range,
      [{ ...episode, completedAt: null, points: null }],
      at(4)
    )
    expect(graph.unit).toBe('items')
    expect(graph.days[2]).toMatchObject({ scope: 1, started: 1, completed: 0 })
  })
  it('serves the frozen series or only the measured outcome for legacy sprints', () => {
    const graph = recordedProgress(range, [episode], at(4))
    const outcome = { scope: metrics(2, 5, 1), completed: metrics(1, 5) }
    expect(closedProgress({ ...outcome, progress: graph }, at(4))).toEqual(
      graph
    )
    expect(closedProgress(outcome, at(4))).toEqual({
      source: 'outcome',
      unit: 'items',
      days: [
        {
          date: '2026-11-04',
          scope: 2,
          completed: 1,
          target: null,
          started: null,
        },
      ],
    })
    expect(closedProgress(null, at(4))).toBeNull()
  })
})
