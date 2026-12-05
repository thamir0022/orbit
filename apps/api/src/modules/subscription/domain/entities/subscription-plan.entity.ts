import { BaseEntity } from '@/shared/domain/base-entity'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { InvalidPlanException } from '../exceptions/invalid-plan.exception'
import {
  assertPlanQuantity,
  PlanEntitlements,
  PlanPricing,
  planResources,
  planFeatures,
  type PlanLimits,
  type PlanFeatures,
} from '../value-objects/plan-terms.vo'

export interface ProviderPlanRefs {
  readonly provider: string
  readonly monthly: string | null
  readonly annual: string | null
}

export interface SubscriptionPlanTerms {
  readonly code: string
  readonly name: string
  readonly description: string
  readonly displayOrder: number
  readonly pricing: PlanPricing
  readonly entitlements: PlanEntitlements
  /** Zero disables new trials. */
  readonly trialDays: number
  readonly available: boolean
  readonly providerPlanRefs: ProviderPlanRefs | null
}

/** Editable catalog fields, expressed in minor currency units and bytes. */
export interface PlanSettings {
  name: string
  description: string
  displayOrder: number
  monthlyPrice: number
  annualPrice: number
  limits: PlanLimits
  features: PlanFeatures
  trialDays: number
  available: boolean
}

export type PlanChanges = Partial<Omit<PlanSettings, 'limits' | 'features'>> & {
  limits?: Partial<PlanLimits>
  features?: Partial<PlanFeatures>
}

/** Database-managed offer. Existing subscriptions retain their agreed price. */
export class SubscriptionPlan extends BaseEntity<string> {
  readonly terms: Readonly<SubscriptionPlanTerms>

  private constructor(
    id: string,
    terms: SubscriptionPlanTerms,
    readonly revision: number
  ) {
    super(id)
    if (
      !UuidUtil.isValid(id) ||
      !/^[a-z][a-z0-9-]*$/.test(terms.code) ||
      !terms.name.trim()
    ) {
      throw new InvalidPlanException(
        'A plan requires a valid id, code and name'
      )
    }
    assertPlanQuantity(terms.trialDays, 'Trial days')
    assertPlanQuantity(terms.displayOrder, 'Display order')
    this.terms = Object.freeze({
      ...terms,
      providerPlanRefs:
        terms.providerPlanRefs && Object.freeze({ ...terms.providerPlanRefs }),
    })
  }

  static create(terms: SubscriptionPlanTerms): SubscriptionPlan {
    SubscriptionPlan.checkDefaultOffer(terms)
    SubscriptionPlan.checkFeatureQuotas(terms.entitlements.limits)
    return new SubscriptionPlan(UuidUtil.generate(), terms, 0)
  }

  static reconstitute(
    id: string,
    terms: SubscriptionPlanTerms,
    revision = 0
  ): SubscriptionPlan {
    return new SubscriptionPlan(id, terms, revision)
  }

  private static checkDefaultOffer(terms: SubscriptionPlanTerms): void {
    if (
      terms.code === 'free' &&
      (!terms.available ||
        terms.pricing.monthly !== 0 ||
        terms.pricing.annual !== 0)
    ) {
      throw new InvalidPlanException(
        'The default Free plan must remain available and free'
      )
    }
  }

  private static checkFeatureQuotas(limits?: Partial<PlanLimits>): void {
    for (const feature of planFeatures) {
      if (limits?.[feature] != null) {
        throw new InvalidPlanException(
          `${feature} is unmetered. Configure access with its feature flag.`
        )
      }
    }
  }

  edit(changes: PlanChanges): SubscriptionPlan {
    SubscriptionPlan.checkFeatureQuotas(changes.limits)
    const current = this.terms
    const limits = { ...current.entitlements.limits }
    const features = { ...current.entitlements.features }
    for (const key of planResources) {
      const value = changes.limits?.[key]
      if (value !== undefined) limits[key] = value
    }
    for (const key of planFeatures) {
      const value = changes.features?.[key]
      if (value !== undefined) features[key] = value
    }
    const pricing = PlanPricing.create(
      changes.monthlyPrice ?? current.pricing.monthly,
      changes.annualPrice ?? current.pricing.annual
    )
    const refs = current.providerPlanRefs
    const terms: SubscriptionPlanTerms = {
      ...current,
      name: changes.name ?? current.name,
      description: changes.description ?? current.description,
      available: changes.available ?? current.available,
      displayOrder: changes.displayOrder ?? current.displayOrder,
      trialDays: changes.trialDays ?? current.trialDays,
      entitlements: PlanEntitlements.create(limits, features),
      pricing,
      providerPlanRefs: refs && {
        provider: refs.provider,
        monthly:
          pricing.monthly === current.pricing.monthly ? refs.monthly : null,
        annual: pricing.annual === current.pricing.annual ? refs.annual : null,
      },
    }
    SubscriptionPlan.checkDefaultOffer(terms)
    return new SubscriptionPlan(this.id, terms, this.revision)
  }

  get code(): string {
    return this.terms.code
  }
  get available(): boolean {
    return this.terms.available
  }
  get monthlyPrice(): number {
    return this.terms.pricing.monthly
  }
  get currency(): 'INR' {
    return this.terms.pricing.currency
  }
}
