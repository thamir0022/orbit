import { Sprint } from './sprint.entity'

const sprint = {
  workspaceId: '0192f8c4-7a1b-7c32-8f4d-123456789abc',
  teamId: '0192f8c4-7a1b-7c32-8f4d-123456789abd',
  createdBy: '0192f8c4-7a1b-7c32-8f4d-123456789abe',
  number: 7,
  startDate: '2026-12-01',
  endDate: '2026-12-14',
  goal: null,
  description: null,
}

it('names a sprint after its team number when the name is omitted', () => {
  expect(Sprint.create(sprint).name).toBe('Sprint 7')
})

it('keeps the number when a custom sprint name changes', () => {
  const planned = Sprint.create({ ...sprint, name: 'Launch' })
  expect(planned.name).toBe('Launch')
  planned.update({ name: 'Launch readiness' })
  expect(planned.number).toBe(7)
})

it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
  'rejects invalid sprint number %d',
  (number) => {
    expect(() => Sprint.create({ ...sprint, name: 'Launch', number })).toThrow()
  }
)
