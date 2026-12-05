import { ValueObject } from '@/shared/domain/value-object'
import { InvalidPlanException } from '../exceptions/invalid-plan.exception'

export const planFeatures = [
  'workItems',
  'documents',
  'sprints',
  'comments',
  'notifications',
] as const
export const planResources = [
  'projects',
  'teams',
  'members',
  'storageBytes',
  ...planFeatures,
] as const

export type PlanLimits = Record<(typeof planResources)[number], number | null>
export type PlanFeatures = Record<(typeof planFeatures)[number], boolean>

export function assertPlanQuantity(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new InvalidPlanException(
      `${field} must be a nonnegative safe integer`
    )
  }
}

/** Catalog prices are expressed in paise for each entire billing interval. */
export class PlanPricing extends ValueObject<{
  monthly: number
  annual: number
}> {
  readonly currency = 'INR'

  static create(monthly: number, annual: number): PlanPricing {
    assertPlanQuantity(monthly, 'Monthly price')
    assertPlanQuantity(annual, 'Annual price')
    return new PlanPricing({ monthly, annual })
  }

  get monthly(): number {
    return this.props.monthly
  }
  get annual(): number {
    return this.props.annual
  }
}

/** Null is unlimited. Zero is a valid finite quota. */
export class PlanEntitlements extends ValueObject<{
  limits: Readonly<PlanLimits>
  features: Readonly<PlanFeatures>
}> {
  static create(limits: PlanLimits, features: PlanFeatures): PlanEntitlements {
    const quotas = { ...limits }
    const flags = { ...features }
    for (const key of planResources) {
      const value = quotas[key]
      if (value !== null) assertPlanQuantity(value, key)
    }
    for (const key of planFeatures) {
      if (typeof flags[key] !== 'boolean') {
        throw new InvalidPlanException(`A boolean flag is required for ${key}`)
      }
    }
    return new PlanEntitlements({
      limits: Object.freeze(quotas),
      features: Object.freeze(flags),
    })
  }

  get limits(): Readonly<PlanLimits> {
    return this.props.limits
  }
  get features(): Readonly<PlanFeatures> {
    return this.props.features
  }
}
