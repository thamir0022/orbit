import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Schema as MongooseSchema } from 'mongoose'
import {
  BillingInterval,
  SubscriptionStatus,
} from '../../../domain/enums/workspace-subscription.enum'

/** One effective plan per workspace, including the price agreed at authorization. */
@Schema({
  collection: 'workspace_subscriptions',
  timestamps: true,
  versionKey: false,
  id: false,
})
export class WorkspaceSubscriptionModel {
  @Prop({
    type: MongooseSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  id!: string

  @Prop({
    type: MongooseSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  workspaceId!: string

  @Prop({ type: MongooseSchema.Types.UUID, required: true, index: true })
  planId!: string

  @Prop({
    type: String,
    enum: Object.values(SubscriptionStatus),
    required: true,
  })
  status!: SubscriptionStatus

  @Prop({ type: String, enum: Object.values(BillingInterval), default: null })
  billingInterval!: BillingInterval | null

  @Prop({ type: String, required: true, match: /^[A-Z]{3}$/ })
  currency!: string

  @Prop({
    type: Number,
    min: 0,
    required: true,
    validate: Number.isSafeInteger,
  })
  recurringAmountMinor!: number

  @Prop({ type: String, default: null })
  provider!: string | null

  @Prop({ type: String, default: null })
  providerSubscriptionId!: string | null

  @Prop({ type: Date, default: null })
  currentPeriodStart!: Date | null

  @Prop({ type: Date, default: null })
  currentPeriodEnd!: Date | null

  @Prop({ type: Boolean, required: true })
  trialEligible!: boolean

  @Prop({ type: Date, default: null })
  trialEndsAt!: Date | null

  @Prop({ type: Boolean, required: true })
  cancelAtPeriodEnd!: boolean

  @Prop({ type: Date, default: null })
  cancelledAt!: Date | null

  createdAt!: Date
  updatedAt!: Date
}

export const WorkspaceSubscriptionSchema = SchemaFactory.createForClass(
  WorkspaceSubscriptionModel
)
WorkspaceSubscriptionSchema.index(
  { provider: 1, providerSubscriptionId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerSubscriptionId: { $type: 'string' } },
  }
)
