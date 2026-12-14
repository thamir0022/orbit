import { Connection, createConnection } from 'mongoose'
import { UUID } from 'mongodb'
import { WorkspaceId } from '@/modules/workspace/domain'
import { TeamId } from '@/modules/team/domain'
import { UserId } from '@/modules/user/domain'
import { TransactionManager } from '@/shared/infrastructure/database/transaction-manager'
import { WorkItem } from '../../../domain/entities/work-item.entity'
import { WorkItemType } from '../../../domain/enums/work-item-type.enum'
import { WorkItemKey } from '../../../domain/value-objects/work-item-key.vo'
import { WorkItemModel, WorkItemSchema } from './schemas/work-item.schema'
import { MongoWorkItemQueryRepository } from './repositories/mongo-work-item-query-repository.adaptor'
import { MongoWorkItemRepository } from './repositories/mongo-work-item-repository.adaptor'
import { DeleteWorkItemUseCase } from '../../../application/usecases/delete-workitem'
import type { ITeamStoryContextService } from '../../../application/services/team-story-context.service'

const uri = process.env.ORBIT_TEST_MONGO_URI
const replicaSuite = uri ? describe : describe.skip

replicaSuite('story subtask persistence', () => {
  const workspaceId = WorkspaceId.create()
  const teamId = TeamId.create()
  const actor = UserId.create()
  let db: Connection
  let items: MongoWorkItemRepository
  let query: MongoWorkItemQueryRepository
  let transactions: TransactionManager
  let sequence = 0

  function item(parent?: WorkItem) {
    sequence += 1
    return WorkItem.create({
      workspaceId: workspaceId.value,
      teamId: teamId.value,
      parentId: parent?.id.value,
      type: parent ? WorkItemType.TASK : WorkItemType.STORY,
      key: WorkItemKey.create(`ORB-${sequence}`),
      number: sequence,
      createdBy: actor.value,
      title: 'Checklist item',
    })
  }

  beforeAll(async () => {
    db = await createConnection(uri!, {
      dbName: 'orbit_subtasks_' + new UUID().toHexString().replaceAll('-', ''),
    }).asPromise()
    const model = db.model<WorkItemModel>('WorkItem', WorkItemSchema)
    await model.init()
    items = new MongoWorkItemRepository(model)
    query = new MongoWorkItemQueryRepository(model)
    transactions = new TransactionManager(db)
    await db
      .collection('users')
      .insertOne({ id: new UUID(actor.value), displayName: 'Teammate' })
  })
  afterAll(async () => {
    if (db) {
      await db.dropDatabase()
      await db.close()
    }
  })

  it('pages persisted children with stable IDs, including completed and unassigned tasks', async () => {
    const story = item()
    const first = item(story)
    const second = item(story)
    second.setSubtaskCompletion(true)
    second.assignTo(actor)
    for (const work of [story, first, second, item(item())])
      await items.save(work)
    const page = (n: number) =>
      query.findMany({
        workspaceId,
        filters: {
          teamId,
          projectId: null,
          type: WorkItemType.TASK,
          parentId: story.id,
        },
        pagination: { page: n, limit: 1 },
        sort: { field: 'number', order: 'desc' },
      })
    expect(await page(1)).toMatchObject({
      total: 2,
      hasNextPage: true,
      items: [
        {
          id: second.id.value,
          parentId: story.id.value,
          status: 'done',
          assignee: { id: actor.value, displayName: 'Teammate' },
        },
      ],
    })
    expect(await page(2)).toMatchObject({
      hasNextPage: false,
      items: [{ id: first.id.value, assignee: null }],
    })
  })

  it('allows either a concurrent child insertion or parent deletion to commit', async () => {
    const story = item()
    const child = item(story)
    await items.save(story)
    const membership = {
      requireActiveMember: jest.fn(),
    } as unknown as ITeamStoryContextService
    const remove = new DeleteWorkItemUseCase(items, membership, transactions)
    const deletion = () =>
      remove.execute({
        workspaceId: workspaceId.value,
        actorId: actor.value,
        key: story.key.value,
      })
    const create = () =>
      transactions.executeTransaction(
        async (session) => {
          const parent = await items.lockStory(
            { workspaceId, teamId, workItemId: story.id },
            { session }
          )
          if (!parent) throw new Error('Parent was deleted')
          await items.save(child, { session })
        },
        { retryTransient: true }
      )
    const results = await Promise.allSettled([create(), deletion()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    if (results[0].status === 'fulfilled') {
      await expect(deletion()).rejects.toThrow('Remove all subtasks')
      await remove.execute({
        workspaceId: workspaceId.value,
        actorId: actor.value,
        key: child.key.value,
      })
      await deletion()
    }
    expect(await items.findById(story.id)).toBeNull()
    expect(await items.findById(child.id)).toBeNull()
  })
})
