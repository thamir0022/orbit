import type { ITransactionOptions } from '@/shared/application/ports/transaction-manager.interface'
import type { WorkspaceSubscription } from '../../domain/entities/workspace-subscription.entity'

export const WORKSPACE_SUBSCRIPTION_REPOSITORY = Symbol(
  'WORKSPACE_SUBSCRIPTION_REPOSITORY'
)

/** Workspace-scoped persistence with optional participation in the caller's transaction. */
export interface IWorkspaceSubscriptionRepository {
  findByWorkspaceId(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<WorkspaceSubscription | null>
  insert(
    record: WorkspaceSubscription,
    options?: ITransactionOptions
  ): Promise<void>
}
