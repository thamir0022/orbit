import { randomUUID } from 'node:crypto'
import { UUID } from 'mongodb'
import { Connection, createConnection, Model } from 'mongoose'
import { TeamId } from '@/modules/team/domain'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { Sprint } from '../../../../domain/entities/sprint.entity'
import { SprintModel, SprintSchema } from '../schemas/sprint.schema'
import { MongoSprintRepository } from './mongo-sprint.repository'
import { MongoSprintQueryRepository } from './mongo-sprint-query.repository'

const uri = process.env.SPRINT_TEST_MONGO_URI
const replica = uri ? describe : describe.skip

replica('sprint numbers on a MongoDB replica set', () => {
  let db: Connection
  let model: Model<SprintModel>
  let repository: MongoSprintRepository
  const workspace = WorkspaceId.create(randomUUID())
  const team = TeamId.create(randomUUID())
  const createdBy = randomUUID()
  const dates = { startDate: '2026-12-01', endDate: '2026-12-15' }
  const build = (number: number, teamId = team.value) =>
    Sprint.create({
      workspaceId: workspace.value,
      teamId,
      number,
      goal: null,
      description: null,
      createdBy,
      ...dates,
    })

  beforeAll(async () => {
    db = await createConnection(uri!, {
      dbName: `orbit_sprint_number_test_${randomUUID().replaceAll('-', '')}`,
    }).asPromise()
    model = db.model<SprintModel>(SprintModel.name, SprintSchema)
    await model.init()
    repository = new MongoSprintRepository(model)
  })

  afterAll(async () => {
    if (db) {
      await db.dropDatabase()
      await db.close()
    }
  })

  it('orders legacy rows, reserves deleted numbers and serializes racing migrations and creates', async () => {
    const date = new Date('2026-01-01')
    const base = {
      workspaceId: new UUID(workspace.value),
      teamId: new UUID(team.value),
      createdAt: date,
      updatedAt: date,
      name: 'Legacy',
      createdBy: new UUID(createdBy),
      status: 'planned',
    }
    const ids = [1, 2, 3].map(
      (digit) => new UUID(`0192f8c4-7a1b-7c32-8f4d-123456789ab${digit}`)
    )
    await model.collection.insertMany([
      { ...base, id: ids[2] },
      { ...base, id: ids[0], createdAt: new Date('2026-02-01') },
      { ...base, id: ids[1], deletedAt: date },
    ])
    const [, , created] = await Promise.all([
      repository.onApplicationBootstrap(),
      repository.onApplicationBootstrap(),
      Promise.all(
        Array.from({ length: 6 }, () =>
          repository.createNumbered(workspace, team, (number) => build(number))
        )
      ),
    ])
    expect(
      created.map((sprint) => sprint.number).sort((a, b) => a - b)
    ).toEqual([4, 5, 6, 7, 8, 9])
    const legacy = await model.find({ name: 'Legacy' }).sort({ id: 1 }).lean()
    expect(legacy.map((sprint) => sprint.number)).toEqual([3, 1, 2])
    expect(legacy.map((sprint) => sprint.updatedAt)).toEqual([date, date, date])
    await repository.onApplicationBootstrap()
    expect(
      (
        await repository.createNumbered(workspace, team, (number) =>
          build(number)
        )
      ).number
    ).toBe(10)

    const otherTeam = TeamId.create(randomUUID())
    const other = await repository.createNumbered(workspace, otherTeam, (n) =>
      build(n, otherTeam.value)
    )
    expect(other.name).toBe('Sprint 1')
    const read = new MongoSprintQueryRepository(model)
    const list = await read.findMany({
      workspaceId: workspace,
      actorId: UserId.create(createdBy),
      filters: { teamId: otherTeam },
      pagination: { page: 1, limit: 20 },
      recoveryTeamIds: [otherTeam],
    })
    expect(list.total).toBe(1)
    expect(list.items[0]).toMatchObject({ id: other.id.value, number: 1 })
    expect(
      await read.findOne({ workspaceId: workspace, teamId: team, number: 1 })
    ).toBeNull()
    expect(
      await read.findOne({
        workspaceId: workspace,
        teamId: otherTeam,
        number: 1,
      })
    ).toMatchObject({ id: other.id.value, number: 1 })
    expect(
      await read.findOne({
        workspaceId: WorkspaceId.create(randomUUID()),
        teamId: otherTeam,
        number: 1,
      })
    ).toBeNull()
    expect(
      await read.findOne({
        workspaceId: workspace,
        teamId: team,
        sprintId: other.id,
      })
    ).toBeNull()
    expect(
      await read.findOne({
        workspaceId: workspace,
        teamId: otherTeam,
        sprintId: other.id,
      })
    ).toMatchObject({ number: 1 })
  })

  it('rolls a failed allocation back before retry', async () => {
    const localTeam = TeamId.create(randomUUID())
    await expect(
      repository.createNumbered(workspace, localTeam, () => {
        throw new Error('invalid draft')
      })
    ).rejects.toThrow('invalid draft')
    expect(
      (
        await repository.createNumbered(workspace, localTeam, (n) =>
          build(n, localTeam.value)
        )
      ).number
    ).toBe(1)
  })
})
