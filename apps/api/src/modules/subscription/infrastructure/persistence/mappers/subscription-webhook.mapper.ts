import { SubscriptionWebhook } from '../../../domain/entities/subscription-webhook.entity'
import type { SubscriptionWebhookModel } from '../schemas/subscription-webhook.schema'

export class SubscriptionWebhookMapper {
  static toPersistence(record: SubscriptionWebhook): SubscriptionWebhookModel {
    return { id: record.id, ...record.details }
  }

  static toDomain(row: SubscriptionWebhookModel): SubscriptionWebhook {
    return SubscriptionWebhook.reconstitute(row.id.toString(), {
      provider: row.provider,
      providerEventId: row.providerEventId,
      eventType: row.eventType,
      providerSubscriptionId: row.providerSubscriptionId,
      providerPaymentId: row.providerPaymentId,
      providerOrderId: row.providerOrderId,
      providerInvoiceId: row.providerInvoiceId,
      occurredAt: row.occurredAt,
      receivedAt: row.receivedAt,
      status: row.status,
    })
  }
}
