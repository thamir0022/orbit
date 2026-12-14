import type { WorkspaceDto } from '@/shared/domain/types'
import type {
  DirectoryStatus,
  WorkspaceDirectoryEntry,
} from './dashboard-reader'

/** Metadata displayed on the platform administrator's workspace profile. */
export interface AdminWorkspaceDetails
  extends
    WorkspaceDirectoryEntry,
    Pick<
      WorkspaceDto,
      | 'ownerId'
      | 'planId'
      | 'subscriptionId'
      | 'trialEndsAt'
      | 'companySize'
      | 'companyType'
      | 'updatedAt'
      | 'settings'
    > {
  location: NonNullable<WorkspaceDto['location']>
  contactInfo: NonNullable<WorkspaceDto['contactInfo']>
  verification: { status: string; method?: string; verifiedAt?: Date }
}

export interface AdminWorkspaceChanges {
  name?: string
  status?: DirectoryStatus
}

export interface AdminWorkspaceMember {
  userId: string
  name: string
  email?: string
  status: DirectoryStatus
  joinedAt?: Date
}

export const ADMIN_WORKSPACES = Symbol('ADMIN_WORKSPACES')
/** Accesses a workspace by its permanent ID after platform administrator authorization. */
export interface AdminWorkspaces {
  workspaceDetails(id: string): Promise<AdminWorkspaceDetails | null>
  updateWorkspace(
    id: string,
    changes: AdminWorkspaceChanges
  ): Promise<AdminWorkspaceDetails | null>
  workspaceMembers(
    id: string,
    page: number
  ): Promise<{
    items: AdminWorkspaceMember[]
    total: number
    page: number
    pageSize: number
  } | null>
}
