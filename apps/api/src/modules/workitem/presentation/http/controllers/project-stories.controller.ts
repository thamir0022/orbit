import { Controller, Get, Inject, Param, Query } from '@nestjs/common'
import { AuthContext } from '@/shared/domain/types'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import { ResponseMessage } from '@/shared/presentation/decorators/response-message.decorator'
import {
  GET_PROJECT_STORIES_USE_CASE,
  type IGetProjectStoriesUseCase,
} from '../../../application/usecases/get-project-stories/get-project-stories.usecase'
import { GetTeamStoriesQuery } from '../dtos/requests/get-team-stories.query'
import { WorkItemResponseMessage } from '../enums/response-message.enum'

/** Exposes the project story list with the same filters as team stories. */
@Controller('projects/:projectKey/stories')
export class ProjectStoriesController {
  constructor(
    @Inject(GET_PROJECT_STORIES_USE_CASE)
    private readonly stories: IGetProjectStoriesUseCase
  ) {}

  /** Read the route's project using the authenticated actor and workspace. */
  @Get()
  @ResponseMessage(WorkItemResponseMessage.WORKITEMS_FETCHED)
  list(
    @CurrentAuth() auth: AuthContext,
    @Param('projectKey') projectKey: string,
    @Query() query: GetTeamStoriesQuery
  ) {
    return this.stories.execute({
      ...query,
      workspaceId: auth.workspaceId!,
      actorId: auth.userId,
      projectKey,
    })
  }
}
