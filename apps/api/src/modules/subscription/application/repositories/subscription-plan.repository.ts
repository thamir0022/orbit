import type { ITransactionOptions } from '@/shared/application/ports/transaction-manager.interface'
import type { SubscriptionPlan } from '../../domain/entities/subscription-plan.entity'

export const SUBSCRIPTION_PLAN_REPOSITORY = Symbol(
  'SUBSCRIPTION_PLAN_REPOSITORY'
)

/** Catalog reads and insert-only seeding by stable plan code. */
export interface ISubscriptionPlanRepository {
  list(): Promise<SubscriptionPlan[]>
  insert(plan: SubscriptionPlan, actorId: string): Promise<void>
  update(plan: SubscriptionPlan, actorId: string): Promise<void>
  findByCode(
    code: string,
    options?: ITransactionOptions
  ): Promise<SubscriptionPlan | null>
  findById(
    id: string,
    options?: ITransactionOptions
  ): Promise<SubscriptionPlan | null>
  insertIfMissing(
    plan: SubscriptionPlan,
    options?: ITransactionOptions
  ): Promise<void>
}
