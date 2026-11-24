import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator'

import {
  DEFAULT_COMMENT_PAGE_LIMIT,
  MAX_COMMENT_PAGE_LIMIT,
} from '../../../../application/models/comment-pagination.model'

/** Shared query contract for cursor-paginated comment reads. */
export class CommentPageQuery {
  @ApiPropertyOptional({
    description: 'Maximum number of comments to return.',
    minimum: 1,
    maximum: MAX_COMMENT_PAGE_LIMIT,
    default: DEFAULT_COMMENT_PAGE_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_COMMENT_PAGE_LIMIT)
  limit?: number

  @ApiPropertyOptional({
    description: 'Opaque cursor returned by the previous page.',
    maxLength: 256,
  })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'Invalid pagination cursor',
  })
  cursor?: string
}
