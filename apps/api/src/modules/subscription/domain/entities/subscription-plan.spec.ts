import { createSeedPlans } from '../../application/plan-seeder'
import { PlanEntitlements, planFeatures } from '../value-objects/plan-terms.vo'
import { SubscriptionPlan } from './subscription-plan.entity'

describe('catalog edits', () => {
  const [free, starter] = createSeedPlans()

  it.each(planFeatures)(
    'rejects numeric quotas for %s on create and edit',
    (feature) => {
      const { limits, features } = starter.terms.entitlements
      const entitlements = PlanEntitlements.create(
        { ...limits, [feature]: 1 },
        features
      )
      expect(() =>
        SubscriptionPlan.create({ ...starter.terms, entitlements })
      ).toThrow()
      expect(() => starter.edit({ limits: { [feature]: 0 } })).toThrow()
    }
  )

  it('can read, edit and correct legacy offers with an unmetered feature quota', () => {
    const { limits, features } = starter.terms.entitlements
    const entitlements = PlanEntitlements.create(
      { ...limits, comments: 2 },
      features
    )
    const legacy = SubscriptionPlan.reconstitute(starter.id, {
      ...starter.terms,
      entitlements,
    })
    expect(
      legacy.edit({ name: 'Revised' }).terms.entitlements.limits.comments
    ).toBe(2)
    expect(
      legacy.edit({ limits: { comments: null } }).terms.entitlements.limits
        .comments
    ).toBeNull()
  })

  it('preserves the plan ID and other terms when editing selected entitlements', () => {
    const revised = starter.edit({
      limits: { projects: null, teams: 0 },
      features: { comments: false },
      trialDays: 0,
      available: false,
    })
    expect(revised.id).toBe(starter.id)
    expect(revised.terms.entitlements.limits).toMatchObject({
      projects: null,
      teams: 0,
      members: 25,
    })
    expect(revised.terms.entitlements.features).toMatchObject({
      comments: false,
      documents: true,
    })
    expect(revised.terms.trialDays).toBe(0)
    expect(revised.available).toBe(false)
    expect(starter.terms.entitlements.limits.projects).toBe(15)
  })

  it('invalidates only the provider mapping for a changed price', () => {
    const mapped = SubscriptionPlan.reconstitute(starter.id, {
      ...starter.terms,
      providerPlanRefs: { provider: 'test', monthly: 'month', annual: 'year' },
    })
    const edited = mapped.edit({
      monthlyPrice: 75000,
      annualPrice: mapped.terms.pricing.annual,
    })
    expect(edited.terms.providerPlanRefs).toEqual({
      provider: 'test',
      monthly: null,
      annual: 'year',
    })
    expect(edited.monthlyPrice).toBe(75000)
  })

  it.each([{ available: false }, { monthlyPrice: 1 }, { annualPrice: 1 }])(
    'protects the Free provisioning contract for %p',
    (change) => {
      expect(() => free.edit(change)).toThrow()
    }
  )
})
