import type { ITransactionOptions } from '@/shared/application'
import type { SubscriptionPlan } from '../domain/entities/subscription-plan.entity'
import type { WorkspaceSubscription } from '../domain/entities/workspace-subscription.entity'
import type { UsageCounts } from '../domain/entities/workspace-usage.entity'
import type { PlanFeatures } from '../domain/value-objects/plan-terms.vo'

export const SUBSCRIPTION_ENTITLEMENTS = Symbol('SUBSCRIPTION_ENTITLEMENTS')
export type CountedResource = 'projects' | 'teams' | 'members' | 'storageBytes'
export type ReservationCounter =
  Exclude<CountedResource, 'storageBytes'> | 'reservedStorageBytes'
export type UsageTransaction = Required<ITransactionOptions>

/** All mutations share the session of the authorized resource operation. */
export interface ISubscriptionEntitlementService {
  resolve(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<{ subscription: WorkspaceSubscription; plan: SubscriptionPlan }>
  getUsage(
    workspaceId: string,
    options?: ITransactionOptions
  ): Promise<UsageCounts>
  requireFeature(
    workspaceId: string,
    feature: keyof PlanFeatures,
    options?: ITransactionOptions
  ): Promise<void>
  checkQuota(
    workspaceId: string,
    resource: CountedResource,
    amount: number,
    options?: ITransactionOptions
  ): Promise<void>
  consume(
    workspaceId: string,
    counter: ReservationCounter,
    amount: number,
    options: UsageTransaction
  ): Promise<void>
  release(
    workspaceId: string,
    counter: keyof UsageCounts,
    amount: number,
    options: UsageTransaction
  ): Promise<void>
  commitStorage(
    workspaceId: string,
    reserved: number,
    actual: number,
    options: UsageTransaction
  ): Promise<void>
}
