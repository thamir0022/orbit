import { Inject, Injectable } from '@nestjs/common'
import { SubscriptionPlan } from '../domain/entities/subscription-plan.entity'
import {
  PlanEntitlements,
  PlanPricing,
} from '../domain/value-objects/plan-terms.vo'
import {
  SUBSCRIPTION_PLAN_REPOSITORY,
  type ISubscriptionPlanRepository,
} from './repositories/subscription-plan.repository'

/** Initial catalog only. Re-running the seeder preserves operator edits. */
export function createSeedPlans(): SubscriptionPlan[] {
  const catalog = [
    {
      name: 'Free',
      monthly: 0,
      annual: 0,
      projects: 3,
      teams: 3,
      members: 10,
      storageBytes: 500_000_000,
      trialDays: 0,
    },
    {
      name: 'Starter',
      monthly: 49_900,
      annual: 499_000,
      projects: 15,
      teams: 10,
      members: 25,
      storageBytes: 5_000_000_000,
      trialDays: 14,
    },
    {
      name: 'Pro',
      monthly: 149_900,
      annual: 1_499_000,
      projects: null,
      teams: 30,
      members: 100,
      storageBytes: 25_000_000_000,
      trialDays: 0,
    },
    {
      name: 'Business',
      monthly: 399_900,
      annual: 3_999_000,
      projects: null,
      teams: null,
      members: 250,
      storageBytes: 100_000_000_000,
      trialDays: 0,
    },
  ]

  return catalog.map(
    ({ name, monthly, annual, trialDays, ...limits }, displayOrder) =>
      SubscriptionPlan.create({
        code: name.toLowerCase(),
        name,
        description: '',
        displayOrder,
        available: true,
        trialDays,
        providerPlanRefs: null,
        pricing: PlanPricing.create(monthly, annual),
        entitlements: PlanEntitlements.create(
          {
            ...limits,
            workItems: null,
            documents: null,
            sprints: null,
            comments: null,
            notifications: null,
          },
          {
            workItems: true,
            documents: true,
            sprints: true,
            comments: true,
            notifications: true,
          }
        ),
      })
  )
}

@Injectable()
export class PlanSeeder {
  constructor(
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly plans: ISubscriptionPlanRepository
  ) {}

  async seed(): Promise<void> {
    for (const plan of createSeedPlans()) await this.plans.insertIfMissing(plan)
  }
}
