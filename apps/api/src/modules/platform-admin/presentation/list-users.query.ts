import { IsIn, IsOptional } from 'class-validator'
import type { ListUsersQuery } from '../application/dashboard-reader'
import { DirectoryQueryDto } from './directory.query'

/** Validates the filters, sort order, and requested page of the admin directory. */
export class ListUsersQueryDto extends DirectoryQueryDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  verified?: 'true' | 'false'

  @IsIn(['name', 'email', 'status', 'createdAt'])
  sort: ListUsersQuery['sort'] = 'createdAt'
}
