import { model } from 'mongoose'
import { WorkspaceSubscription } from '../../../domain/entities/workspace-subscription.entity'
import { WorkspaceUsage } from '../../../domain/entities/workspace-usage.entity'
import {
  BillingInterval,
  SubscriptionStatus,
} from '../../../domain/enums/workspace-subscription.enum'
import { WorkspaceSubscriptionSchema } from '../schemas/workspace-subscription.schema'
import { WorkspaceUsageSchema } from '../schemas/workspace-usage.schema'
import { WorkspaceSubscriptionMapper } from './workspace-subscription.mapper'
import { WorkspaceUsageMapper } from './workspace-usage.mapper'

const workspaceId = '019c74bd-9862-7320-b600-0eed36827f90'
const planId = '019c74bd-9862-7369-b600-0eed36827f90'
const Subscription = model('SubscriptionRoundTrip', WorkspaceSubscriptionSchema)
const Usage = model('UsageRoundTrip', WorkspaceUsageSchema)

it('provisions an active Free subscription with an unused trial and no recurring mandate', async () => {
  const subscription = WorkspaceSubscription.free(workspaceId, planId)
  const record = new Subscription(
    WorkspaceSubscriptionMapper.toPersistence(subscription)
  )
  await record.validate()
  expect(
    WorkspaceSubscriptionMapper.toDomain(record).toPrimitives()
  ).toMatchObject({
    id: subscription.id,
    workspaceId,
    planId,
    status: 'active',
    trialEligible: true,
    recurringAmountMinor: 0,
    billingInterval: null,
    cancelAtPeriodEnd: false,
  })
})

it('preserves a trial deadline, consumed eligibility and authorized annual price on hydration', async () => {
  const free = WorkspaceSubscription.free(workspaceId, planId).toPrimitives()
  const trialEndsAt = new Date('2026-12-16T00:00:00Z')
  const trial = WorkspaceSubscription.reconstitute({
    ...free,
    status: SubscriptionStatus.TRIALING,
    trialEligible: false,
    trialEndsAt,
    billingInterval: BillingInterval.ANNUAL,
    recurringAmountMinor: 499000,
    provider: 'razorpay',
    providerSubscriptionId: 'sub_reference',
    cancelAtPeriodEnd: true,
  })
  const record = new Subscription(
    WorkspaceSubscriptionMapper.toPersistence(trial)
  )
  await record.validate()
  expect(WorkspaceSubscriptionMapper.toDomain(record).toPrimitives()).toEqual(
    trial.toPrimitives()
  )
})

it('counts the founder once and round-trips existing usage above plan limits', async () => {
  expect(WorkspaceUsage.create(workspaceId).counts).toEqual({
    projects: 0,
    teams: 0,
    members: 1,
    storageBytes: 0,
    reservedStorageBytes: 0,
  })
  const counts = {
    projects: 31,
    teams: 4,
    members: 20,
    storageBytes: 1250000000,
    reservedStorageBytes: 512,
  }
  const usage = WorkspaceUsage.create(workspaceId, counts)
  const record = new Usage(WorkspaceUsageMapper.toPersistence(usage))
  await record.validate()
  const restored = WorkspaceUsageMapper.toDomain(record)
  expect(restored.id).toBe(usage.id)
  expect(restored.workspaceId).toBe(workspaceId)
  expect(restored.counts).toEqual(counts)
})

it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1])(
  'rejects invalid usage %s in the domain and schema',
  async (value) => {
    const counts = {
      projects: value,
      teams: 0,
      members: 1,
      storageBytes: 0,
      reservedStorageBytes: 0,
    }
    expect(() => WorkspaceUsage.create(workspaceId, counts)).toThrow()
    const record = new Usage({ id: planId, workspaceId, ...counts })
    await expect(record.validate()).rejects.toHaveProperty('errors.projects')
  }
)
