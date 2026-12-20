import { randomUUID } from 'node:crypto'
import { createConnection, Connection, Schema } from 'mongoose'
import { UUID } from 'mongodb'
import { v7 } from 'uuid'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { TeamId } from '@/modules/team/domain'
import { MongoSprintQueryRepository } from './mongo-sprint-query.repository'
import { MongoSprintWorkItemRepository } from './mongo-sprint-work-item.repository'
import { SprintModel, SprintSchema } from '../schemas/sprint.schema'
import type { SprintWorkItemProps } from '../../../../domain/interfaces/sprint-work-item.interface'

const uri = process.env.SPRINT_TEST_MONGO_URI
const run = uri ? describe : describe.skip
run('sprint analytics and story read models in MongoDB', () => {
  let db: Connection
  let queries: MongoSprintQueryRepository
  let assignments: MongoSprintWorkItemRepository
  const uuid = () => new UUID(v7())
  const workspace = uuid()
  const team = uuid()
  const actor = uuid()
  const sprint = uuid()
  const scope = {
    workspaceId: workspace.toString(),
    teamId: team.toString(),
    sprintId: sprint.toString(),
  }
  const at = (n: number) => new Date(Date.UTC(2026, 9, n))
  const item = (key: string, type = 'story') => ({
    id: uuid(),
    workspaceId: workspace,
    teamId: team,
    key,
    type,
    title: key,
    status: 'todo',
    storyPoints: 3,
  })
  const first = item('ENG-1')
  const second = item('ENG-2')
  const epic = item('ENG-3', 'epic')
  const closedAt = at(20)
  const closeSprint = uuid()

  beforeAll(async () => {
    db = await createConnection(uri!, {
      dbName: 'sprint_read_test_' + randomUUID().replaceAll('-', ''),
      autoIndex: false,
    }).asPromise()
    queries = new MongoSprintQueryRepository(
      db.model(SprintModel.name, SprintSchema)
    )
    assignments = new MongoSprintWorkItemRepository(
      db.model<SprintWorkItemProps>(
        'AssignmentRead',
        new Schema({}, { collection: 'sprint_work_items' })
      ),
      db
    )
    const sprintBase = {
      workspaceId: workspace,
      teamId: team,
      createdBy: actor,
      status: 'completed',
      deletedAt: null,
    }
    const history = [70, 3, 6, 9].map((points, i) => {
      const measured = {
        items: 1,
        points,
        unestimatedItems: 0,
        byType: { story: 1 },
      }
      return {
        ...sprintBase,
        id: uuid(),
        number: i + 1,
        startDate: at(i + 1),
        outcome: { scope: measured, completed: measured },
      }
    })
    const outsiderTeam = uuid()
    await db.collection('team_members').insertMany([
      { workspaceId: workspace, teamId: team, userId: actor, status: 'active' },
      {
        workspaceId: workspace,
        teamId: outsiderTeam,
        userId: actor,
        status: 'inactive',
      },
    ])
    await db.collection('sprints').insertMany([
      ...history,
      {
        ...history[3],
        id: uuid(),
        number: 1,
        teamId: outsiderTeam,
        startDate: at(8),
      },
      {
        ...history[3],
        id: uuid(),
        number: 1,
        workspaceId: uuid(),
        startDate: at(9),
      },
      {
        ...sprintBase,
        id: sprint,
        number: 5,
        name: 'Sprint 5',
        startDate: at(10),
        status: 'active',
      },
    ])
    await db.collection('work_items').insertMany([first, second, epic])
    const assigned = [first, second, epic].map((row, i) => ({
      workspaceId: workspace,
      teamId: team,
      sprintId: sprint,
      id: uuid(),
      workItemId: row.id,
      current: true,
      addedAt: at(i + 1),
      assignedSnapshot: {
        id: row.id.toString(),
        key: row.key,
        type: row.type,
        title: 'Original',
        status: 'todo',
        points: 20,
        deleted: false,
      },
    }))
    const closed = assigned.map((row, i) => ({
      ...row,
      id: uuid(),
      sprintId: closeSprint,
      current: false,
      state: i === 0 ? 'rolled_over' : 'removed',
      removedAt: i === 0 ? closedAt : at(18),
      closedSnapshot: { ...row.assignedSnapshot, title: 'Title at closure' },
    }))
    await db
      .collection('sprint_work_items')
      .insertMany([...assigned, ...closed])
  })
  afterAll(async () => {
    if (db) {
      await db.dropDatabase()
      await db.close()
    }
  })

  it('enriches the page and detail from the latest three previous results across all item types', async () => {
    const workspaceId = WorkspaceId.create(workspace.toString())
    const actorId = UserId.create(actor.toString())
    const page = await queries.findMany({
      workspaceId,
      actorId,
      pagination: { page: 5, limit: 1 },
      sort: { field: 'startDate', order: 'asc' },
    })
    expect(page.total).toBe(5)
    expect(page.items).toHaveLength(1)
    expect(page.items[0]).toMatchObject({
      id: sprint.toString(),
      capacityPercent: 150,
    })
    const detail = await queries.findOne({
      workspaceId,
      teamId: TeamId.create(team.toString()),
      number: 5,
    })
    expect(detail?.capacityPercent).toBe(150)
    const unauthorized = await queries.findMany({
      workspaceId,
      actorId: UserId.create(v7()),
      pagination: { page: 1, limit: 20 },
    })
    expect(unauthorized.total).toBe(0)
  })
  it('paginates the live story subset after applying current types and titles', async () => {
    const page = await assignments.findStories(scope, null, 2, 1)
    expect(page).toMatchObject({
      total: 2,
      hasNextPage: false,
      stories: [{ key: 'ENG-2', title: 'ENG-2' }],
    })
    expect(
      (
        await assignments.findStories(
          { ...scope, workspaceId: v7() },
          null,
          1,
          20
        )
      ).total
    ).toBe(0)
    expect(
      (await assignments.findStories({ ...scope, teamId: v7() }, null, 1, 20))
        .total
    ).toBe(0)
  })
  it('keeps rolled-over stories and excludes earlier removals from the closing snapshot', async () => {
    const page = await assignments.findStories(
      { ...scope, sprintId: closeSprint.toString() },
      closedAt,
      1,
      20
    )
    expect(page).toMatchObject({
      total: 1,
      stories: [{ key: 'ENG-1', title: 'Title at closure', status: 'todo' }],
    })
  })
})
