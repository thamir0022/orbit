import type { HydratedDocument } from 'mongoose'
import { SubscriptionPlan } from '../../../domain/entities/subscription-plan.entity'
import {
  PlanEntitlements,
  PlanPricing,
} from '../../../domain/value-objects/plan-terms.vo'
import type { SubscriptionPlanModel } from '../schemas/subscription-plan.schema'

/** Converts Mongoose nested documents into plain, validated plan terms. */
export class SubscriptionPlanMapper {
  static toDomain(
    doc: HydratedDocument<SubscriptionPlanModel>
  ): SubscriptionPlan {
    const record = doc.toObject()
    return SubscriptionPlan.reconstitute(
      String(doc.id),
      {
        code: record.code,
        name: record.name,
        description: record.description,
        displayOrder: record.displayOrder,
        trialDays: record.trialDays,
        available: record.available,
        providerPlanRefs: record.providerPlanRefs,
        pricing: PlanPricing.create(record.monthlyPrice, record.annualPrice),
        entitlements: PlanEntitlements.create(record.limits, record.features),
      },
      record.revision
    )
  }

  static toPersistence(plan: SubscriptionPlan): SubscriptionPlanModel {
    const { entitlements, pricing, ...metadata } = plan.terms
    return {
      ...metadata,
      id: plan.id,
      currency: pricing.currency,
      monthlyPrice: pricing.monthly,
      annualPrice: pricing.annual,
      limits: { ...entitlements.limits },
      features: { ...entitlements.features },
    }
  }
}
