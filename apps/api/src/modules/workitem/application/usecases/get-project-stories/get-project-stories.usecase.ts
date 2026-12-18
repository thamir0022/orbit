import { Inject, Injectable } from '@nestjs/common'
import {
  PROJECT_REPOSITORY,
  type ProjectRepository,
} from '@/modules/project/application/ports/project-repository.port'
import { ProjectKey } from '@/modules/project/domain/value-objects/project-key.vo'
import { ProjectNotFoundException } from '@/modules/project/domain/exceptions'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { TeamStoryAccessDeniedException } from '../../../domain/exceptions/team-story-access-denied.exception'
import {
  WORK_ITEM_QUERY_REPOSITORY,
  type WorkItemQueryRepository,
} from '../../ports/work-item-query-repository.port'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  type ITeamStoryContextService,
} from '../../services/team-story-context.service'
import type { GetTeamStoriesInput } from '../get-team-stories/get-team-stories.input'
import type { GetTeamStoriesOutput } from '../get-team-stories/get-team-stories.output'

interface GetProjectStoriesInput extends Omit<GetTeamStoriesInput, 'teamKey'> {
  readonly projectKey: string
  readonly actorId: string
}

export interface IGetProjectStoriesUseCase {
  execute(input: GetProjectStoriesInput): Promise<GetTeamStoriesOutput>
}

export const GET_PROJECT_STORIES_USE_CASE = Symbol('GetProjectStoriesUseCase')

/** Lists stories across a project's teams for an active workspace member. */
@Injectable()
export class GetProjectStoriesUseCase implements IGetProjectStoriesUseCase {
  constructor(
    @Inject(TEAM_STORY_CONTEXT_SERVICE)
    private readonly context: ITeamStoryContextService,
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(WORK_ITEM_QUERY_REPOSITORY)
    private readonly stories: WorkItemQueryRepository
  ) {}

  /** Resolve the project inside the actor's workspace before reading any rows. */
  async execute(input: GetProjectStoriesInput): Promise<GetTeamStoriesOutput> {
    if (!input.workspaceId) throw new TeamStoryAccessDeniedException()
    const workspaceId = WorkspaceId.create(input.workspaceId)
    await this.context.requireActiveMember(workspaceId, input.actorId)
    const project = await this.projects.findByWorkspaceIdAndKey({
      workspaceId,
      key: ProjectKey.create(input.projectKey),
    })
    if (!project) throw new ProjectNotFoundException()

    return this.stories.findProjectStories({
      workspaceId,
      projectId: project.id,
      filters: {
        search: input.search,
        statuses: input.statuses,
        backlogOnly: input.backlogOnly,
        priorities: input.priorities,
        assigneeId: input.assigneeId
          ? UserId.create(input.assigneeId)
          : undefined,
      },
      pagination: { page: input.page, limit: input.limit },
      sort: {
        field: input.sortField ?? 'createdAt',
        order: input.sortOrder ?? 'desc',
      },
    })
  }
}
