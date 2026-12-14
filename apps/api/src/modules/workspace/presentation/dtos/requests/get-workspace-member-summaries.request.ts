import { Type } from 'class-transformer'
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { WorkspaceMemberStatus } from '../../../domain'

/** Validates directory pagination and the optional membership status filter. */
export class GetWorkspaceMemberSummariesRequest {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  readonly page: number = 1

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  readonly limit: number = 20

  @ApiPropertyOptional({ enum: WorkspaceMemberStatus })
  @IsOptional()
  @IsEnum(WorkspaceMemberStatus)
  readonly status?: WorkspaceMemberStatus
}
