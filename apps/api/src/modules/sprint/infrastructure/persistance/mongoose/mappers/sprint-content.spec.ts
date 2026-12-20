import { SprintMapper } from './sprint.mapper'
import type { Model } from 'mongoose'
import { WorkspaceId } from '@/modules/workspace/domain'
import { TeamId } from '@/modules/team/domain'
import { MongoSprintQueryRepository } from '../repositories/mongo-sprint-query.repository'
import type { SprintModel } from '../schemas/sprint.schema'
import type { SprintDocument } from '../schemas/sprint.schema'
import { SprintValidationException } from '../../../../domain/exceptions/sprint-validation.exception'

const uuid = '0192f8c4-7a1b-7c32-8f4d-123456789abc'
const date = new Date('2026-12-01')
const stored = (goal: unknown) =>
  ({
    id: uuid,
    number: 1,
    workspaceId: uuid,
    teamId: uuid,
    createdBy: uuid,
    goal,
    name: 'Sprint 1',
    status: 'planned',
    startDate: date,
    endDate: new Date('2026-12-15'),
    createdAt: date,
    updatedAt: date,
  }) as SprintDocument

describe('sprint rich text', () => {
  it('converts legacy text in the public detail projection', async () => {
    const row = {
      ...stored('Publish release notes'),
      description: null,
      createdBy: { id: uuid },
      capacityScope: null,
      capacityHistory: [],
    }
    const model = {
      aggregate: () => ({ exec: () => Promise.resolve([row]) }),
    } as unknown as Model<SprintModel>
    const result = await new MongoSprintQueryRepository(model).findOne({
      workspaceId: WorkspaceId.create(uuid),
      teamId: TeamId.create(uuid),
      number: 1,
    })
    expect(result?.goal).toEqual({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Publish release notes' }],
        },
      ],
    })
  })

  it('reads each legacy line as a paragraph, preserving markup literally', () => {
    const sprint = SprintMapper.toDomain(stored('<b>ship</b>\r\n\r\nrelease'))
    expect(sprint.goal).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '<b>ship</b>' }] },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: 'release' }] },
      ],
    })
  })

  it('round-trips formatted content and searches across formatting boundaries', () => {
    const goal = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Fix ' },
            { type: 'text', text: 'login', marks: [{ type: 'bold' }] },
          ],
        },
      ],
    }
    const sprint = SprintMapper.toDomain(stored(goal))
    expect(SprintMapper.toPersistence(sprint)).toMatchObject({
      goal,
      goalText: 'Fix login',
    })
  })

  it('treats an empty editor as an omitted goal', () => {
    expect(
      SprintMapper.toDomain(
        stored({ type: 'doc', content: [{ type: 'paragraph' }] })
      ).goal
    ).toBeNull()
  })

  it.each([
    { type: 'paragraph' },
    { type: 'doc', content: [{ type: 'text', text: 'outside paragraph' }] },
    { type: 'doc', content: [{ type: 'unknown' }] },
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'x'.repeat(501) }],
        },
      ],
    },
  ])('rejects invalid goal documents', (goal) => {
    expect(() => SprintMapper.toDomain(stored(goal))).toThrow(
      SprintValidationException
    )
  })
})
