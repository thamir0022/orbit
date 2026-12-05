import { model } from 'mongoose'
import { createSeedPlans } from './plan-seeder'
import {
  PlanEntitlements,
  PlanPricing,
} from '../domain/value-objects/plan-terms.vo'
import { SubscriptionPlanMapper } from '../infrastructure/persistence/mappers/subscription-plan.mapper'
import {
  SubscriptionPlanModel,
  SubscriptionPlanSchema,
} from '../infrastructure/persistence/schemas/subscription-plan.schema'

describe('subscription plan catalog', () => {
  const plans = createSeedPlans()

  it('seeds INR prices in paise and limits in counts and bytes', () => {
    expect(
      plans.map((plan) => [
        plan.code,
        plan.currency,
        plan.monthlyPrice,
        plan.terms.pricing.annual,
        plan.terms.entitlements.limits.projects,
        plan.terms.entitlements.limits.teams,
        plan.terms.entitlements.limits.members,
        plan.terms.entitlements.limits.storageBytes,
        plan.terms.trialDays,
      ])
    ).toEqual([
      ['free', 'INR', 0, 0, 3, 3, 10, 500_000_000, 0],
      ['starter', 'INR', 49900, 499000, 15, 10, 25, 5_000_000_000, 14],
      ['pro', 'INR', 149900, 1499000, null, 30, 100, 25_000_000_000, 0],
      ['business', 'INR', 399900, 3999000, null, null, 250, 100_000_000_000, 0],
    ])
    for (const plan of plans) {
      for (const feature of [
        'workItems',
        'documents',
        'sprints',
        'comments',
        'notifications',
      ] as const) {
        expect(plan.terms.entitlements.features[feature]).toBe(true)
        expect(plan.terms.entitlements.limits[feature]).toBeNull()
      }
    }
  })

  it.each([-1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid prices and quota %s',
    (value) => {
      expect(() => PlanPricing.create(value, 0)).toThrow()
      const { limits, features } = plans[0].terms.entitlements
      expect(() =>
        PlanEntitlements.create({ ...limits, members: value }, features)
      ).toThrow()
    }
  )

  it('round trips custom terms, including zero, unlimited and disabled features', async () => {
    const MongoPlan = model<SubscriptionPlanModel>(
      'RoundTripPlan',
      SubscriptionPlanSchema
    )
    const raw = SubscriptionPlanMapper.toPersistence(plans[2])
    raw.limits.projects = 0
    raw.features.sprints = false
    raw.providerPlanRefs = { provider: 'example', monthly: 'mo', annual: 'yr' }
    const doc = new MongoPlan(raw)
    await doc.validate()
    const restored = SubscriptionPlanMapper.toDomain(doc)
    expect(SubscriptionPlanMapper.toPersistence(restored)).toEqual(raw)
  })
})
