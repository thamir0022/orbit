import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Schema as MongoSchema } from 'mongoose'
import { PaymentStatus } from '../../../domain/enums/payment-record.enum'

@Schema({
  collection: 'subscription_payments',
  strict: 'throw',
  versionKey: false,
  id: false,
})
export class SubscriptionPaymentModel {
  @Prop({
    type: MongoSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  id!: string

  @Prop({ type: MongoSchema.Types.UUID, required: true, immutable: true })
  workspaceId!: string

  @Prop({ type: MongoSchema.Types.UUID, required: true, immutable: true })
  subscriptionId!: string

  @Prop({ type: String, required: true })
  provider!: string

  @Prop({ type: String, required: true })
  providerPaymentId!: string

  @Prop({ type: String })
  providerInvoiceId?: string

  @Prop({ type: String, enum: Object.values(PaymentStatus), required: true })
  status!: PaymentStatus

  @Prop({
    type: Number,
    min: 0,
    required: true,
    validate: Number.isSafeInteger,
  })
  amountMinor!: number

  @Prop({ type: String, match: /^[A-Z]{3}$/, required: true })
  currency!: string

  @Prop({ type: Date, required: true })
  occurredAt!: Date
}

export const SubscriptionPaymentSchema = SchemaFactory.createForClass(
  SubscriptionPaymentModel
)
SubscriptionPaymentSchema.index(
  { provider: 1, providerPaymentId: 1 },
  { unique: true }
)
SubscriptionPaymentSchema.index({ workspaceId: 1, occurredAt: -1 })
