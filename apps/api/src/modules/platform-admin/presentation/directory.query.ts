import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator'
import type { DirectoryQuery } from '../application/dashboard-reader'

export class DirectoryPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  page = 1
}

/** Query parameters common to the platform user and workspace directories. */
export abstract class DirectoryQueryDto extends DirectoryPageDto {
  @IsOptional()
  @IsString()
  search?: string

  @IsOptional()
  @IsIn(['active', 'suspended', 'active,suspended', 'suspended,active'])
  status?: string

  @IsIn(['asc', 'desc'])
  order: DirectoryQuery['order'] = 'desc'
}

/** Selecting both states applies no additional status filter. */
export function selectedStatus(status?: string) {
  return status === 'active' || status === 'suspended' ? status : undefined
}
