import { UUID } from 'mongodb'
import { createConnection } from 'mongoose'
import { ProjectId } from '@/modules/project/domain'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { WorkItemPriority } from '../../../domain/enums/work-item-priority.enum'
import { WorkItemStatus } from '../../../domain/enums/work-item-status.enum'
import { MongoWorkItemQueryRepository } from './repositories/mongo-work-item-query-repository.adaptor'
import { WorkItemModel, WorkItemSchema } from './schemas/work-item.schema'

const uri = process.env.ORBIT_TEST_MONGO_URI
const mongoSuite = uri ? describe : describe.skip

/** Exercise project filtering, team resolution and counts using persisted UUIDs. */
mongoSuite('project story list persistence', () => {
  it('pages matching stories across live owning teams in one workspace and project', async () => {
    const db = await createConnection(uri!, {
      dbName:
        'orbit_project_stories_' + new UUID().toHexString().replaceAll('-', ''),
    }).asPromise()
    try {
      const model = db.model<WorkItemModel>('WorkItem', WorkItemSchema)
      await model.init()
      const query = new MongoWorkItemQueryRepository(model)
      const workspaceId = WorkspaceId.create()
      const projectId = ProjectId.create()
      const actor = UserId.create()
      const workspace = new UUID(workspaceId.value)
      const otherWorkspace = new UUID()
      const first = new UUID()
      const second = new UUID()
      const deleted = new UUID()
      const foreign = new UUID()
      await db.collection('teams').insertMany([
        { id: first, key: 'WEB', workspaceId: workspace },
        { id: second, key: 'APP', workspaceId: workspace },
        {
          id: deleted,
          key: 'OLD',
          workspaceId: workspace,
          deletedAt: new Date(),
        },
        { id: foreign, key: 'EXT', workspaceId: otherWorkspace },
      ])
      await db
        .collection('users')
        .insertOne({ id: new UUID(actor.value), displayName: 'Teammate' })
      const base = {
        workspaceId: workspace,
        projectId: new UUID(projectId.value),
        teamId: first,
        createdBy: new UUID(actor.value),
        assigneeId: new UUID(actor.value),
        type: 'story',
        status: 'todo',
        priority: 'high',
        title: 'Release',
      }
      const fixtures = [
        {},
        { teamId: second, status: 'done' },
        { type: 'task' },
        { projectId: new UUID() },
        { workspaceId: otherWorkspace },
        { teamId: deleted },
        { teamId: foreign },
        { title: 'Unrelated' },
        { priority: 'low' },
        { status: 'backlog' },
        { assigneeId: new UUID() },
        { deletedAt: new Date() },
      ]
      const storyId = new UUID()
      await db.collection('work_items').insertMany(
        fixtures.map((overrides, index) => ({
          ...base,
          ...overrides,
          id: index === 0 ? storyId : new UUID(),
          key: 'ROW-' + (index + 1),
          number: index + 1,
        }))
      )
      const sprintId = new UUID()
      const assignments = db.collection('sprint_work_items')
      const assignment = {
        workspaceId: workspace,
        teamId: first,
        workItemId: storyId,
        sprintId,
      }
      await db.collection('sprints').insertOne({
        id: sprintId,
        workspaceId: workspace,
        teamId: first,
        name: 'Release sprint',
      })
      await assignments.insertMany([
        { ...assignment, sprintId: new UUID(), current: false },
        { ...assignment, current: true },
      ])
      const page = (n: number, backlogOnly = false) =>
        query.findProjectStories({
          workspaceId,
          projectId,
          filters: {
            backlogOnly,
            statuses: [WorkItemStatus.TODO, WorkItemStatus.DONE],
            priorities: [WorkItemPriority.HIGH],
            assigneeId: actor,
            search: 'release',
          },
          pagination: { page: n, limit: 1 },
          sort: { field: 'number', order: 'asc' },
        })
      expect(await page(1)).toMatchObject({
        total: 2,
        page: 1,
        limit: 1,
        hasNextPage: true,
        items: [
          {
            key: 'ROW-1',
            teamKey: 'WEB',
            sprintId: sprintId.toString(),
            sprint: { id: sprintId.toString(), name: 'Release sprint' },
          },
        ],
      })
      expect(await page(2)).toMatchObject({
        total: 2,
        page: 2,
        hasNextPage: false,
        items: [{ key: 'ROW-2', teamKey: 'APP' }],
      })
      expect(await page(3)).toMatchObject({
        total: 2,
        items: [],
        hasNextPage: false,
      })
      expect(await page(1, true)).toMatchObject({ total: 0, items: [] })
      await assignments.updateOne(
        { ...assignment, current: true },
        { $set: { current: false } }
      )
      expect(await page(1, true)).toMatchObject({
        total: 1,
        items: [{ key: 'ROW-1', sprintId: null, sprint: null }],
      })
      expect(await assignments.countDocuments({ workItemId: storyId })).toBe(2)
    } finally {
      await db.dropDatabase()
      await db.close()
    }
  })
})
