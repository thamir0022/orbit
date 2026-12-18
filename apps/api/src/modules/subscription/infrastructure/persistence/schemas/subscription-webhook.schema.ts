import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Schema as MongoSchema } from 'mongoose'
import { WebhookStatus } from '../../../domain/enums/payment-record.enum'

@Schema({
  collection: 'subscription_webhooks',
  strict: 'throw',
  versionKey: false,
  id: false,
})
export class SubscriptionWebhookModel {
  @Prop({
    type: MongoSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  id!: string

  @Prop({ type: String, required: true })
  provider!: string

  @Prop({ type: String, required: true })
  providerEventId!: string

  @Prop({ type: String, required: true })
  eventType!: string

  @Prop({ type: String })
  providerSubscriptionId?: string

  @Prop({ type: String })
  providerPaymentId?: string

  /** Links payment and order notifications to the prepaid purchase. */
  @Prop({ type: String })
  providerOrderId?: string

  @Prop({ type: String })
  providerInvoiceId?: string

  @Prop({ type: Date, required: true })
  occurredAt!: Date

  @Prop({ type: Date, required: true })
  receivedAt!: Date

  @Prop({ type: String, enum: Object.values(WebhookStatus), required: true })
  status!: WebhookStatus
}

export const SubscriptionWebhookSchema = SchemaFactory.createForClass(
  SubscriptionWebhookModel
)
SubscriptionWebhookSchema.index(
  { provider: 1, providerEventId: 1 },
  { unique: true }
)
SubscriptionWebhookSchema.index({ status: 1, receivedAt: 1 })
