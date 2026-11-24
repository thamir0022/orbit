import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsDefined,
  IsEnum,
  IsObject,
  IsOptional,
  IsUUID,
} from 'class-validator'

import { CommentTargetType } from '../../../../domain/enums/comment-target-type.enum'
import type { CommentContentDocument } from '../../../../domain/interfaces/comment-content.interface'

/** Validates incoming root-comment and reply creation requests. */
export class CreateCommentRequest {
  @ApiProperty({
    enum: CommentTargetType,
    example: CommentTargetType.WORK_ITEM,
  })
  @IsEnum(CommentTargetType)
  targetType!: CommentTargetType

  @ApiProperty({
    format: 'uuid',
    description: 'Stable UUID of the Work Item or Project.',
  })
  @IsUUID('all')
  targetId!: string

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Root comment UUID when creating a reply.',
  })
  @IsOptional()
  @IsUUID('all')
  parentId?: string

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'This implementation looks good.',
            },
          ],
        },
      ],
    },
  })
  @IsDefined()
  @IsObject()
  content!: CommentContentDocument
}
