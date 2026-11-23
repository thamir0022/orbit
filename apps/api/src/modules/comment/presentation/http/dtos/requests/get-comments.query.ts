import { ApiProperty } from '@nestjs/swagger'
import { IsEnum, IsUUID } from 'class-validator'

import { CommentTargetType } from '../../../../domain/enums/comment-target-type.enum'
import { CommentPageQuery } from './comment-page.query'

/** Query parameters for listing root comments on a resource. */
export class GetCommentsQuery extends CommentPageQuery {
  @ApiProperty({
    enum: CommentTargetType,
    example: CommentTargetType.WORK_ITEM,
  })
  @IsEnum(CommentTargetType)
  targetType!: CommentTargetType

  @ApiProperty({
    description: 'UUID of the Work Item or Project.',
    format: 'uuid',
  })
  @IsUUID('all')
  targetId!: string
}
