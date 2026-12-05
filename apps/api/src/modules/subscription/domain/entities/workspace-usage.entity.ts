import { BaseEntity } from '@/shared/domain/base-entity'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { WorkspaceBillingException } from '../exceptions/workspace-billing.exception'

/** Membership includes the owner, active members and valid pending invitation reservations. */
export interface UsageCounts {
  readonly projects: number
  readonly teams: number
  readonly members: number
  readonly storageBytes: number
  readonly reservedStorageBytes: number
}

/** Actual usage can exceed a workspace's current limits after a downgrade or migration. */
export class WorkspaceUsage extends BaseEntity<string> {
  readonly counts: UsageCounts

  private constructor(
    id: string,
    readonly workspaceId: string,
    counts: UsageCounts
  ) {
    super(id)
    if (!UuidUtil.isValid(id) || !UuidUtil.isValid(workspaceId)) {
      throw new WorkspaceBillingException('Invalid usage or workspace ID')
    }
    const { projects, teams, members, storageBytes, reservedStorageBytes } =
      counts
    if (
      ![projects, teams, members, storageBytes, reservedStorageBytes].every(
        (count) => Number.isSafeInteger(count) && count >= 0
      ) ||
      members < 1
    ) {
      throw new WorkspaceBillingException(
        'Workspace usage requires nonnegative integer counters and at least the owner'
      )
    }
    this.counts = Object.freeze({
      projects,
      teams,
      members,
      storageBytes,
      reservedStorageBytes,
    })
  }

  static create(
    workspaceId: string,
    counts: UsageCounts = {
      projects: 0,
      teams: 0,
      members: 1,
      storageBytes: 0,
      reservedStorageBytes: 0,
    }
  ): WorkspaceUsage {
    return new WorkspaceUsage(UuidUtil.generate(), workspaceId, counts)
  }

  static reconstitute(
    id: string,
    workspaceId: string,
    counts: UsageCounts
  ): WorkspaceUsage {
    return new WorkspaceUsage(id, workspaceId, counts)
  }
}
