import { BaseEntity } from '@/shared/domain/base-entity'
import { UuidUtil } from '@/shared/utils/uuid.util'
import {
  BillingInterval,
  SubscriptionStatus,
} from '../enums/workspace-subscription.enum'
import { WorkspaceBillingException } from '../exceptions/workspace-billing.exception'

export interface WorkspaceSubscriptionProps {
  id: string
  workspaceId: string
  planId: string
  status: SubscriptionStatus
  billingInterval: BillingInterval | null
  currency: string
  recurringAmountMinor: number
  provider: string | null
  providerSubscriptionId: string | null
  currentPeriodStart: Date | null
  currentPeriodEnd: Date | null
  trialEligible: boolean
  trialEndsAt: Date | null
  cancelAtPeriodEnd: boolean
  cancelledAt: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Stores the effective plan and the recurring terms agreed by this workspace. */
export class WorkspaceSubscription extends BaseEntity<string> {
  private readonly terms: WorkspaceSubscriptionProps

  private constructor(props: WorkspaceSubscriptionProps) {
    super(props.id)
    if (
      ![props.id, props.workspaceId, props.planId].every((id) =>
        UuidUtil.isValid(id)
      )
    ) {
      throw new WorkspaceBillingException(
        'Invalid subscription, workspace or plan ID'
      )
    }
    if (
      !Object.values(SubscriptionStatus).includes(props.status) ||
      (props.billingInterval !== null &&
        !Object.values(BillingInterval).includes(props.billingInterval))
    ) {
      throw new WorkspaceBillingException(
        'Invalid subscription status or billing interval'
      )
    }
    if (
      !Number.isSafeInteger(props.recurringAmountMinor) ||
      props.recurringAmountMinor < 0 ||
      !/^[A-Z]{3}$/.test(props.currency)
    ) {
      throw new WorkspaceBillingException('Invalid recurring price')
    }
    if (
      [
        props.currentPeriodStart,
        props.currentPeriodEnd,
        props.trialEndsAt,
        props.cancelledAt,
        props.createdAt,
        props.updatedAt,
      ].some((date) => date !== null && !Number.isFinite(date?.getTime?.()))
    ) {
      throw new WorkspaceBillingException('Invalid subscription date')
    }
    if (
      (props.currentPeriodStart === null) !==
        (props.currentPeriodEnd === null) ||
      (props.currentPeriodStart &&
        props.currentPeriodEnd &&
        props.currentPeriodEnd <= props.currentPeriodStart)
    ) {
      throw new WorkspaceBillingException('Invalid subscription billing period')
    }
    if (
      (props.provider === null) !== (props.providerSubscriptionId === null) ||
      props.provider?.trim() === '' ||
      props.providerSubscriptionId?.trim() === ''
    ) {
      throw new WorkspaceBillingException(
        'A provider subscription reference requires both a provider and an ID'
      )
    }
    if (
      props.status === SubscriptionStatus.TRIALING &&
      (!props.trialEndsAt || props.trialEligible || !props.billingInterval)
    ) {
      throw new WorkspaceBillingException(
        'A trial requires a billing interval, expiry and consumed eligibility'
      )
    }
    this.terms = structuredClone(props)
  }

  /** Starts a workspace without a recurring mandate and preserves its future trial eligibility. */
  static free(workspaceId: string, planId: string): WorkspaceSubscription {
    const now = new Date()
    return new WorkspaceSubscription({
      id: UuidUtil.generate(),
      workspaceId,
      planId,
      status: SubscriptionStatus.ACTIVE,
      billingInterval: null,
      currency: 'INR',
      recurringAmountMinor: 0,
      provider: null,
      providerSubscriptionId: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      trialEligible: true,
      trialEndsAt: null,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  static reconstitute(
    props: WorkspaceSubscriptionProps
  ): WorkspaceSubscription {
    return new WorkspaceSubscription(props)
  }

  get workspaceId(): string {
    return this.terms.workspaceId
  }

  get planId(): string {
    return this.terms.planId
  }

  /** Resolves trial, cancellation and overdue access deadlines from the agreed billing term. */
  hasExpired(now: Date): boolean {
    const { status, currentPeriodEnd, trialEndsAt, cancelAtPeriodEnd } =
      this.terms
    if (status === SubscriptionStatus.EXPIRED) return true
    const end =
      status === SubscriptionStatus.TRIALING
        ? trialEndsAt
        : (currentPeriodEnd ?? trialEndsAt)
    if (
      cancelAtPeriodEnd ||
      status === SubscriptionStatus.CANCELLED ||
      status === SubscriptionStatus.TRIALING
    ) {
      return !end || now >= end
    }
    if (status === SubscriptionStatus.PAST_DUE) {
      const renewalGraceMs = 7 * 24 * 60 * 60 * 1000
      return (
        !currentPeriodEnd ||
        now.getTime() >= currentPeriodEnd.getTime() + renewalGraceMs
      )
    }
    return false
  }

  toPrimitives(): WorkspaceSubscriptionProps {
    return structuredClone(this.terms)
  }
}
