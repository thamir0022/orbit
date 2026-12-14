import { ProjectId } from '@/modules/project/domain'
import { ProjectNotFoundException } from '@/modules/project/domain/exceptions'
import type { ProjectRepository } from '@/modules/project/application/ports/project-repository.port'
import { WorkspaceId } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import { WorkItemPriority } from '../../../domain/enums/work-item-priority.enum'
import { WorkItemStatus } from '../../../domain/enums/work-item-status.enum'
import { TeamStoryAccessDeniedException } from '../../../domain/exceptions/team-story-access-denied.exception'
import type { WorkItemQueryRepository } from '../../ports/work-item-query-repository.port'
import type { ITeamStoryContextService } from '../../services/team-story-context.service'
import { GetProjectStoriesUseCase } from './get-project-stories.usecase'

const workspaceId = WorkspaceId.create()
const projectId = ProjectId.create()
const actorId = UserId.create().value
const input = {
  workspaceId: workspaceId.value,
  actorId,
  projectKey: 'ORB',
  page: 1,
  limit: 20,
}

/** Model a project visible only in its original workspace. */
function fixture() {
  const context = { requireActiveMember: jest.fn() }
  const projects = {
    findByWorkspaceIdAndKey: jest.fn(
      ({ workspaceId: scope }: { workspaceId: WorkspaceId }) =>
        Promise.resolve(scope.equals(workspaceId) ? { id: projectId } : null)
    ),
  }
  const stories = { findProjectStories: jest.fn() }
  const useCase = new GetProjectStoriesUseCase(
    context as unknown as ITeamStoryContextService,
    projects as unknown as ProjectRepository,
    stories as unknown as WorkItemQueryRepository
  )
  return { useCase, context, projects, stories }
}

describe('project stories', () => {
  it('passes the resolved project and requested list filters to the read model', async () => {
    const { useCase, stories } = fixture()
    await useCase.execute({
      ...input,
      search: 'release',
      statuses: [WorkItemStatus.DONE],
      priorities: [WorkItemPriority.HIGH],
      assigneeId: actorId,
      page: 2,
      limit: 5,
      sortField: 'title',
      sortOrder: 'asc',
    })
    expect(stories.findProjectStories).toHaveBeenCalledWith({
      workspaceId,
      projectId,
      filters: {
        search: 'release',
        statuses: ['done'],
        priorities: ['high'],
        assigneeId: UserId.create(actorId),
      },
      pagination: { page: 2, limit: 5 },
      sort: { field: 'title', order: 'asc' },
    })
  })

  it('checks membership before exposing project existence or stories', async () => {
    const { useCase, context, projects, stories } = fixture()
    context.requireActiveMember.mockRejectedValue(
      new TeamStoryAccessDeniedException()
    )
    await expect(useCase.execute(input)).rejects.toThrow(
      TeamStoryAccessDeniedException
    )
    expect(context.requireActiveMember).toHaveBeenCalledWith(
      workspaceId,
      actorId
    )
    expect(projects.findByWorkspaceIdAndKey).not.toHaveBeenCalled()
    expect(stories.findProjectStories).not.toHaveBeenCalled()
  })

  it('rejects a project key belonging only to another workspace', async () => {
    const { useCase, stories } = fixture()
    await expect(
      useCase.execute({ ...input, workspaceId: WorkspaceId.create().value })
    ).rejects.toThrow(ProjectNotFoundException)
    expect(stories.findProjectStories).not.toHaveBeenCalled()
  })
})
