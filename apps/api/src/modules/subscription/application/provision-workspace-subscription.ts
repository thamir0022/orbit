import { Inject, Injectable } from '@nestjs/common'
import type { ITransactionOptions } from '@/shared/application'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import {
  SUBSCRIPTION_PLAN_REPOSITORY,
  type ISubscriptionPlanRepository,
} from './repositories/subscription-plan.repository'
import {
  WORKSPACE_USAGE_REPOSITORY,
  type IWorkspaceUsageRepository,
} from './repositories/workspace-usage.repository'
import {
  WORKSPACE_SUBSCRIPTION_REPOSITORY,
  type IWorkspaceSubscriptionRepository,
} from './repositories/workspace-subscription.repository'
import {
  WorkspaceUsage,
  type UsageCounts,
} from '../domain/entities/workspace-usage.entity'
import { WorkspaceSubscription } from '../domain/entities/workspace-subscription.entity'

export const PROVISION_WORKSPACE_SUBSCRIPTION = Symbol(
  'PROVISION_WORKSPACE_SUBSCRIPTION'
)

export interface IProvisionWorkspaceSubscription {
  provision(
    workspaceId: string,
    options: Required<ITransactionOptions>,
    loadUsage?: () => Promise<UsageCounts>
  ): Promise<{ planId: string; subscriptionId: string }>
}

/** Initializes missing records in the workspace creator's or backfill's transaction. */
@Injectable()
export class ProvisionWorkspaceSubscription implements IProvisionWorkspaceSubscription {
  constructor(
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly plans: ISubscriptionPlanRepository,
    @Inject(WORKSPACE_SUBSCRIPTION_REPOSITORY)
    private readonly subscriptions: IWorkspaceSubscriptionRepository,
    @Inject(WORKSPACE_USAGE_REPOSITORY)
    private readonly usage: Pick<
      IWorkspaceUsageRepository,
      'findByWorkspaceId' | 'insert'
    >
  ) {}

  async provision(
    workspaceId: string,
    options: Required<ITransactionOptions>,
    loadUsage?: () => Promise<UsageCounts>
  ) {
    let subscription = await this.subscriptions.findByWorkspaceId(
      workspaceId,
      options
    )
    if (!subscription) {
      const plan = await this.plans.findByCode('free', options)
      if (
        !plan?.available ||
        plan.monthlyPrice !== 0 ||
        plan.terms.pricing.annual !== 0
      ) {
        throw new DomainException({
          code: 'DEFAULT_SUBSCRIPTION_PLAN_UNAVAILABLE',
          message: 'The Free subscription plan is unavailable',
          statusCode: 503,
        })
      }
      subscription = WorkspaceSubscription.free(workspaceId, plan.id)
      await this.subscriptions.insert(subscription, options)
    }
    if (!(await this.usage.findByWorkspaceId(workspaceId, options))) {
      const usage = WorkspaceUsage.create(workspaceId, await loadUsage?.())
      await this.usage.insert(usage, options)
    }
    return { planId: subscription.planId, subscriptionId: subscription.id }
  }
}
