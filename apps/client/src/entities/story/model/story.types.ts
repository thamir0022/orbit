import type {
  WorkItemPriority,
  WorkItemStatus,
  WorkItemSummary,
} from '@/entities/work-item'

/** Each story carries its owning team so project views can link across teams. */
export interface Story extends WorkItemSummary {
  readonly teamKey: string
}

export interface GetStoriesParams {
  readonly workspaceId: string
  readonly scope: 'team' | 'project'
  readonly scopeKey: string
  readonly page?: number
  readonly limit?: number
  readonly search?: string
  readonly backlogOnly?: boolean
  readonly sprintId?: string
  readonly statuses?: readonly WorkItemStatus[]
  readonly priorities?: readonly WorkItemPriority[]
  readonly sortField?: StorySortField
  readonly sortOrder?: StorySortOrder
}

/** Sort fields supported by the team stories API and list-table headers. */
export const STORY_SORT_FIELDS = [
  'title',
  'status',
  'priority',
  'storyPoints',
] as const

export type StorySortField = (typeof STORY_SORT_FIELDS)[number]

export type StorySortOrder = 'asc' | 'desc'

export function isStorySortField(value: string): value is StorySortField {
  return STORY_SORT_FIELDS.includes(value as StorySortField)
}

export interface GetStoriesResponse {
  readonly items: readonly Story[]
  readonly total: number
  readonly page: number
  readonly limit: number
  readonly hasNextPage: boolean
}
