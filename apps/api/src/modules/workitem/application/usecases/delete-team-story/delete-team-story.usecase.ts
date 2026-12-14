import { Inject, Injectable } from '@nestjs/common'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  type ITeamStoryContextService,
} from '../../services/team-story-context.service'
import type { DeleteTeamStoryInput } from './delete-team-story.input'
import type { IDeleteTeamStoryUseCase } from './delete-team-story.interface'
import {
  DELETE_WORK_ITEM_USE_CASE,
  type IDeleteWorkItemUseCase,
} from '../delete-workitem'

@Injectable()
export class DeleteTeamStoryUseCase implements IDeleteTeamStoryUseCase {
  constructor(
    @Inject(TEAM_STORY_CONTEXT_SERVICE)
    private readonly contextService: ITeamStoryContextService,
    @Inject(DELETE_WORK_ITEM_USE_CASE)
    private readonly deleteWorkItem: IDeleteWorkItemUseCase
  ) {}

  async execute(input: DeleteTeamStoryInput): Promise<void> {
    const context = await this.contextService.resolve(input)
    await this.deleteWorkItem.execute({
      ...input,
      storyTeamId: context.team.id.value,
    })
  }
}
