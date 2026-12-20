import type { JSONContent } from '@/shared/lib/tiptap'

export type SprintStatus = 'planned' | 'active' | 'completed' | 'cancelled'
export type SprintSortField = 'name' | 'startDate' | 'endDate' | 'status'

/** Read model shared by sprint lists and the current sprint overview. */
export interface Sprint {
  readonly number: number
  readonly capacityPercent: number | null
  readonly id: string
  readonly teamId: string
  readonly name: string
  readonly goal?: JSONContent | null
  readonly description?: JSONContent | null
  readonly status: SprintStatus
  readonly startDate: string
  readonly endDate: string
  readonly committedPoints: number | null
  readonly completedPoints: number | null
}

export interface SprintListParams {
  readonly teamId: string
  readonly page: number
  readonly limit: number
  readonly status?: SprintStatus
  readonly sortField: SprintSortField
  readonly sortOrder: 'asc' | 'desc'
}

export interface SprintList {
  readonly sprints: Sprint[]
  readonly total: number
  readonly page: number
  readonly limit: number
  readonly hasNextPage: boolean
}

export interface SprintMetrics {
  readonly items: number
  readonly points: number
  readonly unestimatedItems: number
  readonly byType: Record<string, number>
}

export interface SprintOutcome {
  readonly scope: SprintMetrics
  readonly completed: SprintMetrics
  readonly rolledOver: SprintMetrics
  readonly cancelled: SprintMetrics
  readonly added: SprintMetrics
  readonly removed: SprintMetrics
}

export interface SprintSummary {
  readonly number: number
  readonly progress: SprintProgress | null
  readonly sprintId: string
  readonly status: SprintStatus
  readonly commitment: SprintMetrics | null
  readonly outcome: SprintOutcome | null
  readonly live: SprintOutcome | null
}

export interface SprintProgress {
  readonly source: 'recorded' | 'outcome'
  readonly unit: 'items' | 'points'
  readonly days: {
    readonly date: string
    readonly scope: number | null
    readonly started: number | null
    readonly completed: number | null
    readonly target: number | null
  }[]
}

export interface SprintStories {
  readonly stories: {
    readonly id: string
    readonly key: string
    readonly title: string
    readonly status: import('@/entities/work-item').WorkItemStatus
    readonly deleted: boolean
  }[]
  readonly page: number
  readonly limit: number
  readonly total: number
  readonly hasNextPage: boolean
}
