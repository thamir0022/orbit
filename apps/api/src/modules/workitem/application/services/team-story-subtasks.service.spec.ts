import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import type { ITransactionManager } from '@/shared/application/ports/transaction-manager.interface'
import type { ClientSession } from 'mongoose'
import { WorkItem } from '../../domain/entities/work-item.entity'
import { WorkItemStatus } from '../../domain/enums/work-item-status.enum'
import { WorkItemType } from '../../domain/enums/work-item-type.enum'
import { WorkItemNotFoundException } from '../../domain/exceptions'
import { WorkItemKey } from '../../domain/value-objects/work-item-key.vo'
import {
  CreateStorySubtaskRequest,
  UpdateStorySubtaskRequest,
} from '../../presentation/http/dtos/requests/story-subtask.request'
import type { WorkItemRepository } from '../ports/work-item-repository.port'
import type { WorkItemQueryRepository } from '../ports/work-item-query-repository.port'
import type { ITeamStoryContextService } from './team-story-context.service'
import { TeamStorySubtasksService } from './team-story-subtasks.service'

const input = {
  workspaceId: '01943759-e000-7000-8000-000000000001',
  actorId: '01943759-e000-7000-8000-000000000002',
  teamKey: 'ORB',
  storyKey: 'ORB-1',
}
const teamId = '01943759-e000-7000-8000-000000000003'
const projectId = '01943759-e000-7000-8000-000000000004'

function fixture(storyProject?: string) {
  const story = WorkItem.create({
    ...input,
    teamId,
    projectId: storyProject,
    type: WorkItemType.STORY,
    key: WorkItemKey.create('ORB-1'),
    number: 1,
    title: 'Release',
    createdBy: input.actorId,
    acceptanceCriteria: ['Build passes'],
  })
  const task = WorkItem.create({
    ...input,
    teamId,
    projectId: storyProject,
    type: WorkItemType.TASK,
    key: WorkItemKey.create('ORB-2'),
    number: 2,
    title: 'Run tests',
    parentId: story.id.value,
    createdBy: input.actorId,
  })
  const context = {
    resolve: jest.fn().mockResolvedValue({
      workspaceId: story.workspaceId,
      team: { id: story.teamId },
    }),
    findStory: jest.fn().mockResolvedValue(story),
  }
  const repo = {
    lockStory: jest.fn().mockResolvedValue(story),
    findByWorkspaceIdAndKey: jest.fn().mockResolvedValue(task),
    save: jest.fn(),
  }
  const query = {
    findMany: jest.fn(),
    findByWorkspaceIdAndTeamIdAndId: jest
      .fn()
      .mockResolvedValue({ type: WorkItemType.STORY }),
  }
  const create = { execute: jest.fn() }
  const session = {} as ClientSession
  const tx: ITransactionManager = {
    executeTransaction: (fn) => fn(session),
  }
  const service = new TeamStorySubtasksService(
    context as unknown as ITeamStoryContextService,
    repo as unknown as WorkItemRepository,
    query as unknown as WorkItemQueryRepository,
    create,
    tx
  )
  return { service, context, story, task, repo, query, create, session }
}

describe('team story detail and subtasks', () => {
  it('returns project and acceptance criteria with the authorized story', async () => {
    const { service } = fixture(projectId)
    expect(await service.detail(input)).toMatchObject({
      workItem: { projectId, acceptanceCriteria: ['Build passes'] },
    })
  })

  it.each([undefined, projectId])(
    'lists every status within the exact story project %s',
    async (project) => {
      const { service, query, story } = fixture(project)
      await service.list({ ...input, page: 2, limit: 1 })
      expect(query.findMany).toHaveBeenCalledWith({
        workspaceId: story.workspaceId,
        filters: {
          teamId: story.teamId,
          projectId: story.projectId,
          parentId: story.id,
          type: WorkItemType.TASK,
        },
        pagination: { page: 2, limit: 1 },
        sort: { field: 'number', order: 'desc' },
      })
    }
  )

  it('derives creation scope and creator from the authorized story and actor', async () => {
    const { service, create, story } = fixture(projectId)
    await service.create({ ...input, title: 'Write notes' })
    expect(create.execute).toHaveBeenCalledWith({
      actorId: input.actorId,
      workspaceId: input.workspaceId,
      teamId,
      projectId,
      parentId: story.id.value,
      type: WorkItemType.TASK,
      title: 'Write notes',
    })
  })

  it('does not create when the authenticated actor cannot resolve the team', async () => {
    const { service, context, create } = fixture()
    context.resolve.mockRejectedValue(new Error('Forbidden'))
    await expect(
      service.create({ ...input, title: 'Write notes' })
    ).rejects.toThrow('Forbidden')
    expect(create.execute).not.toHaveBeenCalled()
  })

  it('completes, retries, and reopens a backlog task', async () => {
    const { service, task, repo, session } = fixture()
    const toggle = (status: WorkItemStatus.DONE | WorkItemStatus.TODO) =>
      service.update({ ...input, taskKey: 'ORB-2', status })
    await toggle(WorkItemStatus.DONE)
    expect(task.isCompleted).toBe(true)
    const completedAt = task.completedAt
    await toggle(WorkItemStatus.DONE)
    expect(task.completedAt).toEqual(completedAt)
    await toggle(WorkItemStatus.TODO)
    expect(task.completedAt).toBeNull()
    expect(task.status).toBe(WorkItemStatus.TODO)
    expect(repo.save).toHaveBeenCalledWith(task, { session })
  })

  it.each(['parent', 'type', 'project', 'team', 'deleted parent'])(
    'rejects a mismatched %s before writing the child',
    async (mismatch) => {
      const { service, task, repo, story } = fixture()
      if (mismatch === 'parent') task.setParent(null)
      if (mismatch === 'type') task.changeType(WorkItemType.BUG)
      if (mismatch === 'project')
        task.assignToProject(fixture(projectId).story.projectId)
      if (mismatch === 'team')
        repo.findByWorkspaceIdAndKey.mockResolvedValue({
          ...task,
          type: WorkItemType.TASK,
          parentId: story.id,
          teamId: { equals: () => false },
        })
      if (mismatch === 'deleted parent') repo.lockStory.mockResolvedValue(null)
      await expect(
        service.update({
          ...input,
          taskKey: 'ORB-2',
          status: WorkItemStatus.DONE,
        })
      ).rejects.toBeInstanceOf(WorkItemNotFoundException)
      expect(repo.save).not.toHaveBeenCalled()
    }
  )

  it('rejects extra creation fields, blank titles and unsupported target statuses', async () => {
    const options = { whitelist: true, forbidNonWhitelisted: true }
    const create = plainToInstance(CreateStorySubtaskRequest, {
      title: '  ',
      parentId: 'another',
    })
    expect(
      (await validate(create, options)).map((e) => e.property).sort()
    ).toEqual(['parentId', 'title'])
    const update = plainToInstance(UpdateStorySubtaskRequest, {
      status: 'cancelled',
    })
    expect((await validate(update, options)).map((e) => e.property)).toEqual([
      'status',
    ])
  })
})
