import type { ITransactionOptions } from '@/shared/application/ports/transaction-manager.interface'
import type {
  UsageCounts,
  WorkspaceUsage,
} from '../../domain/entities/workspace-usage.entity'
import type {
  ReservationCounter,
  UsageTransaction,
} from '../subscription-entitlement.port'

export const WORKSPACE_USAGE_REPOSITORY = Symbol('WORKSPACE_USAGE_REPOSITORY')

/** Workspace-scoped persistence with optional participation in the caller's transaction. */
export interface IWorkspaceUsageRepository {
  expirePendingInvitations(
    workspaceId: string,
    options: UsageTransaction
  ): Promise<number>
  findEffectiveCounts(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<UsageCounts | null>
  tryConsume(
    workspaceId: string,
    counter: ReservationCounter,
    amount: number,
    ceiling: number,
    options: UsageTransaction
  ): Promise<boolean>
  tryRelease(
    workspaceId: string,
    counter: keyof UsageCounts,
    amount: number,
    options: UsageTransaction
  ): Promise<boolean>
  commitStorage(
    workspaceId: string,
    reserved: number,
    actual: number,
    options: UsageTransaction
  ): Promise<boolean>
  findByWorkspaceId(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<WorkspaceUsage | null>
  insert(record: WorkspaceUsage, options?: ITransactionOptions): Promise<void>
}
