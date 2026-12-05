import { SubscriptionPayment } from '../../../domain/entities/subscription-payment.entity'
import type { SubscriptionPaymentModel } from '../schemas/subscription-payment.schema'

export class SubscriptionPaymentMapper {
  static toPersistence(record: SubscriptionPayment): SubscriptionPaymentModel {
    return { id: record.id, ...record.details }
  }

  static toDomain(row: SubscriptionPaymentModel): SubscriptionPayment {
    return SubscriptionPayment.reconstitute(row.id.toString(), {
      workspaceId: row.workspaceId.toString(),
      subscriptionId: row.subscriptionId.toString(),
      provider: row.provider,
      providerPaymentId: row.providerPaymentId,
      providerInvoiceId: row.providerInvoiceId,
      status: row.status,
      amountMinor: row.amountMinor,
      currency: row.currency,
      occurredAt: row.occurredAt,
    })
  }
}
