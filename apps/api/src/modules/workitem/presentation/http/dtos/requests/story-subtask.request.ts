import { ApiProperty, PickType } from '@nestjs/swagger'
import { IsIn } from 'class-validator'
import { GetTeamStoriesQuery } from './get-team-stories.query'
import { WorkItemStatus } from '../../../../domain/enums/work-item-status.enum'
import { CreateTeamStoryRequest } from './create-team-story.request'

export class ListStorySubtasksQuery extends PickType(GetTeamStoriesQuery, [
  'page',
  'limit',
] as const) {}

export class CreateStorySubtaskRequest extends PickType(
  CreateTeamStoryRequest,
  ['title'] as const
) {}

export class UpdateStorySubtaskRequest {
  @ApiProperty({ enum: [WorkItemStatus.TODO, WorkItemStatus.DONE] })
  @IsIn([WorkItemStatus.TODO, WorkItemStatus.DONE])
  readonly status!: WorkItemStatus.TODO | WorkItemStatus.DONE
}
