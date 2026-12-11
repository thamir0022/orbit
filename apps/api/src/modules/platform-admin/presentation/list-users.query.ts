import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator'
import type { ListUsersQuery } from '../application/dashboard-reader'

/** Validates the filters, sort order, and requested page of the admin directory. */
export class ListUsersQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  page = 1

  @IsOptional()
  @IsString()
  search?: string

  @IsOptional()
  @IsIn(['active', 'suspended', 'active,suspended', 'suspended,active'])
  status?: string

  @IsOptional()
  @IsIn(['true', 'false'])
  verified?: 'true' | 'false'

  @IsIn(['name', 'email', 'status', 'createdAt'])
  sort: ListUsersQuery['sort'] = 'createdAt'

  @IsIn(['asc', 'desc'])
  order: ListUsersQuery['order'] = 'desc'
}
