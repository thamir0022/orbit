import type { UserPreferencesData } from '@/modules/user/domain'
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
/** States visible in the platform directories. */
export type DirectoryStatus = 'active' | 'suspended'
/** Filters and ordering shared by the platform directories. */
export interface DirectoryQuery {
  page: number
  search?: string
  status?: DirectoryStatus
  order: 'asc' | 'desc'
}
/** Account-specific filters and sortable fields. */
export interface ListUsersQuery extends DirectoryQuery {
  verified?: boolean
  sort: 'name' | 'email' | 'status' | 'createdAt'
}
/** Exposes the account fields displayed in the admin users table. */
export interface UserDirectoryEntry extends Omit<DirectoryEntry, 'detail'> {
  email: string
  status: DirectoryStatus
  emailVerified: boolean
}
/** Filters and ordering supported by the platform workspace directory. */
export interface ListWorkspacesQuery extends DirectoryQuery {
  sort: 'name' | 'slug' | 'status' | 'createdAt'
}
/** Workspace details and the public name of the owner shown in the directory. */
export interface WorkspaceDirectoryEntry {
  id: string
  name: string
  slug: string
  ownerName: string
  status: DirectoryStatus
  createdAt: Date
}
/** Account information visible to a platform administrator. */
export interface AdminUserDetails extends UserDirectoryEntry {
  firstName?: string
  lastName?: string
  updatedAt?: Date
  lastLoginAt?: Date
  authProvider: string
  hasPassword: boolean
  passwordUpdatedAt?: Date
  mfaEnabled: boolean
  loginAttempts: number
  lockedUntil?: Date
  timezone: string
  locale: string
  preferences: UserPreferencesData
}
/** Provides read-only dashboard metrics, previews, and platform directories. */
export interface DashboardReader {
  userDetails(id: string): Promise<AdminUserDetails | null>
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
  listWorkspaces(query: ListWorkspacesQuery): Promise<{
    items: WorkspaceDirectoryEntry[]
    total: number
    page: number
    pageSize: number
  }>
}
