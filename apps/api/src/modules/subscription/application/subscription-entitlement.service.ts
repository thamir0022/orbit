import { Inject, Injectable } from '@nestjs/common'
import type { ITransactionOptions } from '@/shared/application'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import {
  WORKSPACE_USAGE_REPOSITORY,
  type IWorkspaceUsageRepository,
} from './repositories/workspace-usage.repository'
import {
  WORKSPACE_SUBSCRIPTION_REPOSITORY,
  type IWorkspaceSubscriptionRepository,
} from './repositories/workspace-subscription.repository'
import {
  SUBSCRIPTION_PLAN_REPOSITORY,
  type ISubscriptionPlanRepository,
} from './repositories/subscription-plan.repository'
import { SubscriptionStatus } from '../domain/enums/workspace-subscription.enum'
import type { PlanFeatures } from '../domain/value-objects/plan-terms.vo'
import type { UsageCounts } from '../domain/entities/workspace-usage.entity'
import type {
  CountedResource,
  ReservationCounter,
  UsageTransaction,
  ISubscriptionEntitlementService,
} from './subscription-entitlement.port'

function requireAmount(value: number) {
  if (!Number.isSafeInteger(value) || value < 1)
    throw new RangeError('Quota changes require a positive safe integer')
}

function usageOf(usage: UsageCounts, resource: CountedResource) {
  return resource === 'storageBytes'
    ? usage.storageBytes + usage.reservedStorageBytes
    : usage[resource]
}

function exceeded(
  entitlement: CountedResource,
  currentUsage: number,
  requestedAmount: number,
  limit: number
) {
  return new DomainException({
    code: 'SUBSCRIPTION_LIMIT_EXCEEDED',
    statusCode: 409,
    message: `The workspace has insufficient ${entitlement} capacity`,
    details: { entitlement, currentUsage, requestedAmount, limit },
  })
}

function unavailable() {
  return new DomainException({
    code: 'SUBSCRIPTION_DATA_UNAVAILABLE',
    statusCode: 503,
    message:
      'Workspace subscription or usage is missing. Run subscription:sync.',
  })
}

/** Resolves effective plan terms from the catalog and enforces workspace-scoped capacity. */
@Injectable()
export class SubscriptionEntitlementService implements ISubscriptionEntitlementService {
  constructor(
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly plans: ISubscriptionPlanRepository,
    @Inject(WORKSPACE_SUBSCRIPTION_REPOSITORY)
    private readonly subscriptions: IWorkspaceSubscriptionRepository,
    @Inject(WORKSPACE_USAGE_REPOSITORY)
    private readonly usage: IWorkspaceUsageRepository
  ) {}

  async resolve(workspaceId: string, options?: ITransactionOptions) {
    const subscription = await this.subscriptions.findByWorkspaceId(
      workspaceId,
      options
    )
    if (!subscription) throw unavailable()
    const { status, currentPeriodEnd, trialEndsAt, cancelAtPeriodEnd } =
      subscription.toPrimitives()
    const end =
      status === SubscriptionStatus.TRIALING
        ? trialEndsAt
        : (currentPeriodEnd ?? trialEndsAt)
    const expired =
      status === SubscriptionStatus.EXPIRED ||
      ((cancelAtPeriodEnd ||
        status === SubscriptionStatus.TRIALING ||
        status === SubscriptionStatus.CANCELLED) &&
        (!end || end.getTime() <= Date.now()))
    const plan = expired
      ? await this.plans.findByCode('free', options)
      : await this.plans.findById(subscription.planId, options)
    if (!plan) throw unavailable()
    return { subscription, plan }
  }

  async getUsage(workspaceId: string, options?: ITransactionOptions) {
    const counts = await this.usage.findEffectiveCounts(workspaceId, options)
    if (!counts) throw unavailable()
    return counts
  }

  async requireFeature(
    workspaceId: string,
    feature: keyof PlanFeatures,
    options?: ITransactionOptions
  ) {
    const { plan } = await this.resolve(workspaceId, options)
    if (!plan.terms.entitlements.features[feature])
      throw new DomainException({
        code: 'SUBSCRIPTION_FEATURE_UNAVAILABLE',
        statusCode: 403,
        message: `The workspace plan does not include ${feature}`,
        details: { entitlement: feature },
      })
  }

  async checkQuota(
    workspaceId: string,
    resource: CountedResource,
    amount: number,
    options?: ITransactionOptions
  ) {
    requireAmount(amount)
    const { plan } = await this.resolve(workspaceId, options)
    const limit = plan.terms.entitlements.limits[resource]
    const current = usageOf(await this.getUsage(workspaceId, options), resource)
    if (limit !== null && current > limit - amount)
      throw exceeded(resource, current, amount, limit)
  }

  async consume(
    workspaceId: string,
    counter: ReservationCounter,
    amount: number,
    options: UsageTransaction
  ) {
    requireAmount(amount)
    const resource =
      counter === 'reservedStorageBytes' ? 'storageBytes' : counter
    const { plan } = await this.resolve(workspaceId, options)
    const limit = plan.terms.entitlements.limits[resource]
    if (counter === 'members') {
      const expired = await this.usage.expirePendingInvitations(
        workspaceId,
        options
      )
      if (expired > 0)
        await this.release(workspaceId, 'members', expired, options)
    }
    if (
      await this.usage.tryConsume(
        workspaceId,
        counter,
        amount,
        limit ?? Number.MAX_SAFE_INTEGER,
        options
      )
    )
      return
    const row = await this.usage.findByWorkspaceId(workspaceId, options)
    if (!row) throw unavailable()
    if (limit === null)
      throw new RangeError('Workspace usage exceeds the safe integer range')
    throw exceeded(resource, usageOf(row.counts, resource), amount, limit)
  }

  async release(
    workspaceId: string,
    counter: keyof UsageCounts,
    amount: number,
    options: UsageTransaction
  ) {
    requireAmount(amount)
    if (!(await this.usage.tryRelease(workspaceId, counter, amount, options)))
      throw unavailable()
  }

  async commitStorage(
    workspaceId: string,
    reserved: number,
    actual: number,
    options: UsageTransaction
  ) {
    requireAmount(reserved)
    requireAmount(actual)
    if (actual > reserved)
      throw new RangeError('Verified bytes exceed the upload reservation')
    if (
      !(await this.usage.commitStorage(workspaceId, reserved, actual, options))
    )
      throw unavailable()
  }
}
