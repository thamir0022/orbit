import { UuidUtil } from '@/shared/utils/uuid.util'
import {
  BillingInterval,
  SubscriptionStatus,
} from '../enums/workspace-subscription.enum'
import { WorkspaceSubscription } from './workspace-subscription.entity'

/** Confirms that expiry is anchored to the paid term, even for delayed renewal events. */
describe('workspace subscription expiry', () => {
  const base = WorkspaceSubscription.free(
    UuidUtil.generate(),
    UuidUtil.generate()
  ).toPrimitives()
  const end = new Date('2026-07-01T00:00:00Z')
  const pastDue = WorkspaceSubscription.reconstitute({
    ...base,
    status: SubscriptionStatus.PAST_DUE,
    billingInterval: BillingInterval.MONTHLY,
    currentPeriodStart: new Date('2026-06-01T00:00:00Z'),
    currentPeriodEnd: end,
  })

  it('preserves paid access until exactly seven days after the paid term', () => {
    expect(pastDue.hasExpired(new Date('2026-07-07T23:59:59.999Z'))).toBe(false)
    expect(pastDue.hasExpired(new Date('2026-07-08T00:00:00Z'))).toBe(true)
  })

  it('expires an unconverted trial at its deadline without granting a renewal grace period', () => {
    const trial = WorkspaceSubscription.reconstitute({
      ...base,
      status: SubscriptionStatus.TRIALING,
      billingInterval: BillingInterval.MONTHLY,
      trialEligible: false,
      trialEndsAt: end,
    })
    expect(trial.hasExpired(end)).toBe(true)
  })
})
