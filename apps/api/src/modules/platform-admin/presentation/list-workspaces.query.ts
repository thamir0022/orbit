import { IsIn } from 'class-validator'
import type { ListWorkspacesQuery } from '../application/dashboard-reader'
import { DirectoryQueryDto } from './directory.query'

/** Validates the workspace directory's sortable fields. */
export class ListWorkspacesQueryDto extends DirectoryQueryDto {
  @IsIn(['name', 'slug', 'status', 'createdAt'])
  sort: ListWorkspacesQuery['sort'] = 'createdAt'
}
