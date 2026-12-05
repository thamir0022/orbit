import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Schema as MongoSchema } from 'mongoose'
import type { ProviderPlanRefs } from '../../../domain/entities/subscription-plan.entity'
import {
  planFeatures,
  planResources,
  type PlanFeatures,
  type PlanLimits,
} from '../../../domain/value-objects/plan-terms.vo'

const quantity = {
  type: Number,
  min: 0,
  validate: Number.isSafeInteger,
  required: true,
}
const nested = { _id: false, id: false, strict: 'throw' } as const
const limitsSchema = new MongoSchema(
  Object.fromEntries(
    planResources.map((key) => [
      key,
      {
        type: Number,
        default: null,
        validate: (value: number | null) =>
          value === null || (Number.isSafeInteger(value) && value >= 0),
      },
    ])
  ),
  nested
)
const featuresSchema = new MongoSchema(
  Object.fromEntries(
    planFeatures.map((key) => [key, { type: Boolean, required: true }])
  ),
  nested
)
const refsSchema = new MongoSchema(
  {
    provider: { type: String, required: true },
    monthly: { type: String, default: null },
    annual: { type: String, default: null },
  },
  nested
)

/** Global catalog. Codes and domain identifiers uniquely identify offers. */
@Schema({
  collection: 'subscription_plans',
  timestamps: true,
  strict: 'throw',
  versionKey: false,
  id: false,
})
export class SubscriptionPlanModel {
  @Prop({
    type: MongoSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  id!: string

  @Prop({
    type: String,
    required: true,
    unique: true,
    immutable: true,
    match: /^[a-z][a-z0-9-]*$/,
  })
  code!: string

  @Prop({ type: String, required: true })
  name!: string

  @Prop({ type: String, default: '' })
  description!: string

  @Prop(quantity)
  displayOrder!: number

  @Prop({ type: String, enum: ['INR'], required: true })
  currency!: 'INR'

  @Prop(quantity)
  monthlyPrice!: number

  @Prop(quantity)
  annualPrice!: number

  @Prop({ type: limitsSchema, required: true })
  limits!: PlanLimits

  @Prop({ type: featuresSchema, required: true })
  features!: PlanFeatures

  @Prop(quantity)
  trialDays!: number

  @Prop({ type: Boolean, required: true })
  available!: boolean

  @Prop({ type: refsSchema, default: null })
  providerPlanRefs!: ProviderPlanRefs | null

  @Prop({ type: Number, default: 0, min: 0 })
  revision?: number

  @Prop({ type: MongoSchema.Types.UUID, immutable: true })
  createdBy?: string

  @Prop({ type: MongoSchema.Types.UUID })
  updatedBy?: string
}

export const SubscriptionPlanSchema = SchemaFactory.createForClass(
  SubscriptionPlanModel
)
SubscriptionPlanSchema.index({ available: 1, displayOrder: 1 })
