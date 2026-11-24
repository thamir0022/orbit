import { ApiProperty } from '@nestjs/swagger'
import { IsDefined, IsInt, IsObject, Min } from 'class-validator'

import type { CommentContentDocument } from '../../../../domain/interfaces/comment-content.interface'

/** Validates content changes and the client's expected revision. */
export class UpdateCommentRequest {
  @ApiProperty({
    example: 1,
    minimum: 1,
    description: 'Revision received when the comment was last fetched.',
  })
  @IsInt()
  @Min(1)
  revision!: number

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Updated TipTap document JSON.',
  })
  @IsDefined()
  @IsObject()
  content!: CommentContentDocument
}
