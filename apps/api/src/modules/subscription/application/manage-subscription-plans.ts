import { Inject, Injectable } from '@nestjs/common'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import {
  SubscriptionPlan,
  type PlanChanges,
  type PlanSettings,
} from '../domain/entities/subscription-plan.entity'
import {
  PlanEntitlements,
  PlanPricing,
} from '../domain/value-objects/plan-terms.vo'
import {
  SUBSCRIPTION_PLAN_REPOSITORY,
  type ISubscriptionPlanRepository,
} from './repositories/subscription-plan.repository'

export const MANAGE_SUBSCRIPTION_PLANS = Symbol('MANAGE_SUBSCRIPTION_PLANS')
export type NewSubscriptionPlan = PlanSettings & { code: string }
export type AdminPlan = NewSubscriptionPlan & { id: string; currency: 'INR' }
export interface IManageSubscriptionPlans {
  list(): Promise<AdminPlan[]>
  get(id: string): Promise<AdminPlan>
  create(input: NewSubscriptionPlan, actorId: string): Promise<AdminPlan>
  update(id: string, changes: PlanChanges, actorId: string): Promise<AdminPlan>
}

function toAdminPlan(plan: SubscriptionPlan): AdminPlan {
  const {
    code,
    name,
    description,
    displayOrder,
    pricing,
    entitlements,
    trialDays,
    available,
  } = plan.terms
  return {
    id: plan.id,
    code,
    name,
    description,
    displayOrder,
    currency: pricing.currency,
    monthlyPrice: pricing.monthly,
    annualPrice: pricing.annual,
    limits: entitlements.limits,
    features: entitlements.features,
    trialDays,
    available,
  }
}

/** Platform catalog operations. Workspace billing agreements live in a separate repository. */
@Injectable()
export class ManageSubscriptionPlans implements IManageSubscriptionPlans {
  constructor(
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly plans: ISubscriptionPlanRepository
  ) {}

  async list() {
    return (await this.plans.list()).map(toAdminPlan)
  }

  async get(id: string) {
    return toAdminPlan(await this.requirePlan(id))
  }

  async create(input: NewSubscriptionPlan, actorId: string) {
    const {
      monthlyPrice,
      annualPrice,
      limits,
      features,
      code,
      name,
      description,
      available,
      displayOrder,
      trialDays,
    } = input
    const plan = SubscriptionPlan.create({
      code,
      name,
      description,
      available,
      displayOrder,
      trialDays,
      pricing: PlanPricing.create(monthlyPrice, annualPrice),
      entitlements: PlanEntitlements.create(limits, features),
      providerPlanRefs: null,
    })
    await this.plans.insert(plan, actorId)
    return toAdminPlan(plan)
  }

  async update(id: string, changes: PlanChanges, actorId: string) {
    const plan = (await this.requirePlan(id)).edit(changes)
    await this.plans.update(plan, actorId)
    return toAdminPlan(plan)
  }

  private async requirePlan(id: string) {
    const plan = await this.plans.findById(id)
    if (!plan)
      throw new DomainException({
        code: 'SUBSCRIPTION_PLAN_NOT_FOUND',
        message: 'Subscription plan not found',
        statusCode: 404,
      })
    return plan
  }
}
