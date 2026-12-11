import type {
  bucketCounts,
  DashboardPeriod,
  DateRange,
} from './dashboard-metrics'

export const DASHBOARD_READER = Symbol('DASHBOARD_READER')
type Series = ReturnType<typeof bucketCounts>
export interface DirectoryEntry {
  id: string
  name: string
  detail: string
  createdAt: Date
  avatarUrl?: string
}
type Metric = { total: number; current: Series; previous: Series }
/** Account states visible in the administrator directory. */
export type DirectoryStatus = 'active' | 'suspended'
/** Describes the normalized filters and ordering for a directory page. */
export interface ListUsersQuery {
  page: number
  search?: string
  status?: DirectoryStatus
  verified?: boolean
  sort: 'name' | 'email' | 'status' | 'createdAt'
  order: 'asc' | 'desc'
}
/** Exposes the account fields displayed in the admin users table. */
export interface UserDirectoryEntry extends Omit<DirectoryEntry, 'detail'> {
  email: string
  status: DirectoryStatus
  emailVerified: boolean
}
/** Provides read-only dashboard metrics, previews, and account listings. */
export interface DashboardReader {
  metrics(period: DashboardPeriod): Promise<{
    current: DateRange
    previous: DateRange
    users: Metric
    workspaces: Metric
  }>
  list(
    kind: 'users' | 'workspaces',
    page: number
  ): Promise<{ items: DirectoryEntry[]; hasMore: boolean }>
  listUsers(query: ListUsersQuery): Promise<{
    items: UserDirectoryEntry[]
    total: number
    page: number
    pageSize: number
  }>
}
