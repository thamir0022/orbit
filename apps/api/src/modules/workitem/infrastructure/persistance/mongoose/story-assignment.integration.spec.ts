import { Connection, createConnection } from 'mongoose'
import { UUID } from 'mongodb'
import type { ProjectRepository } from '@/modules/project/application/ports/project-repository.port'
import type { TeamRepository } from '@/modules/team/application/ports/team-repository.port'
import { TeamId } from '@/modules/team/domain'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId, WorkspaceMemberStatus } from '@/modules/workspace/domain'
import {
  WorkspaceMemberNotActiveException,
  WorkspaceMemberNotFoundException,
} from '@/modules/workspace/domain/exceptions/workspace.exception'
import { WorkspaceMemberRepository } from '@/modules/workspace/infrastructure/persistence/repository/workspace-member.repository'
import {
  type WorkspaceMemberDocument,
  WorkspaceMemberModel,
  WorkspaceMemberSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace-member.schema'
import { TeamStoryContextService } from '../../../application/services/team-story-context.service'
import { UpdateTeamStoryUseCase } from '../../../application/usecases/update-team-story/update-team-story.usecase'
import { WorkItem } from '../../../domain/entities/work-item.entity'
import { WorkItemKey } from '../../../domain/value-objects/work-item-key.vo'
import { MongoWorkItemQueryRepository } from './repositories/mongo-work-item-query-repository.adaptor'
import { MongoWorkItemRepository } from './repositories/mongo-work-item-repository.adaptor'
import { WorkItemModel, WorkItemSchema } from './schemas/work-item.schema'

const uri = process.env.ORBIT_TEST_MONGO_URI
const mongoSuite = uri ? describe : describe.skip

mongoSuite('story assignment', () => {
  const workspaceId = WorkspaceId.create()
  const teamId = TeamId.create()
  const actor = UserId.create()
  const teammate = UserId.create()
  const suspended = UserId.create()
  const outsider = UserId.create()
  const input = {
    workspaceId: workspaceId.value,
    teamKey: 'ORB',
    actorId: actor.value,
    key: 'ORB-1',
  }
  const story = WorkItem.create({
    workspaceId: workspaceId.value,
    teamId: teamId.value,
    key: WorkItemKey.create(input.key),
    number: 1,
    createdBy: actor.value,
    title: 'Plan launch',
  })
  let db: Connection
  let members: WorkspaceMemberRepository
  let query: MongoWorkItemQueryRepository
  let update: UpdateTeamStoryUseCase

  /** Reads the persisted assignee through the same projection as story detail. */
  const reload = () =>
    query.findByWorkspaceIdAndTeamIdAndId({
      workspaceId,
      teamId,
      workItemId: story.id,
    })

  beforeAll(async () => {
    db = await createConnection(uri!, {
      dbName:
        'orbit_story_assignment_' +
        new UUID().toHexString().replaceAll('-', ''),
    }).asPromise()
    db.model(WorkspaceMemberModel.name, WorkspaceMemberSchema)
    const memberModel = db.model<WorkspaceMemberDocument>(
      WorkspaceMemberModel.name
    )
    const itemModel = db.model<WorkItemModel>(
      WorkItemModel.name,
      WorkItemSchema
    )
    const items = new MongoWorkItemRepository(itemModel)
    members = new WorkspaceMemberRepository(memberModel)
    query = new MongoWorkItemQueryRepository(itemModel)
    const context = new TeamStoryContextService(
      {
        findByWorkspaceIdAndKey: jest.fn().mockResolvedValue({ id: teamId }),
      } as unknown as TeamRepository,
      members,
      items,
      {} as ProjectRepository
    )
    update = new UpdateTeamStoryUseCase(context, items, query)
    for (const user of [actor, teammate, suspended, outsider]) {
      await db.collection('users').insertOne({
        id: new UUID(user.value),
        displayName: user === teammate ? 'Teammate' : 'Member',
      })
      await memberModel.create({
        id: new UUID().toString(),
        workspaceId:
          user === outsider ? WorkspaceId.create().value : workspaceId.value,
        userId: user.value,
        roleId: new UUID().toString(),
        status:
          user === suspended
            ? WorkspaceMemberStatus.SUSPENDED
            : WorkspaceMemberStatus.ACTIVE,
      })
    }
    await items.save(story)
  })

  afterAll(async () => {
    if (db) {
      await db.dropDatabase()
      await db.close()
    }
  })

  it('pages only eligible identities while preserving the unfiltered directory', async () => {
    const params = {
      workspaceId: workspaceId.value,
      limit: 1,
      status: WorkspaceMemberStatus.ACTIVE,
    }
    const first = await members.findSummaries({ ...params, page: 1 })
    const second = await members.findSummaries({ ...params, page: 2 })
    expect(first.meta).toMatchObject({ total: 2, totalPages: 2 })
    expect([first.data[0].id, second.data[0].id].sort()).toEqual(
      [actor.value, teammate.value].sort()
    )
    const all = await members.findSummaries({
      workspaceId: workspaceId.value,
      limit: 10,
      page: 1,
    })
    expect(all.meta.total).toBe(3)
  })

  it('persists assignment, preserves it on unrelated edits, and explicitly clears it', async () => {
    await update.execute({ ...input, assigneeId: teammate.value })
    expect((await reload())?.assignee).toMatchObject({
      id: teammate.value,
      displayName: 'Teammate',
    })
    await update.execute({ ...input, title: 'Launch checklist' })
    expect((await reload())?.assignee?.id).toBe(teammate.value)
    await update.execute({ ...input, assigneeId: null })
    expect((await reload())?.assignee).toBeNull()
  })

  it('rejects assignment to suspended and other-workspace members', async () => {
    await expect(
      update.execute({ ...input, assigneeId: suspended.value })
    ).rejects.toThrow(WorkspaceMemberNotActiveException)
    await expect(
      update.execute({ ...input, assigneeId: outsider.value })
    ).rejects.toThrow(WorkspaceMemberNotFoundException)
  })
})
