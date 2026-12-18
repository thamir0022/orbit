import { BaseEntity } from '@/shared/domain/base-entity'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { WebhookStatus } from '../enums/payment-record.enum'
import { InvalidBillingRecordException } from '../exceptions/billing-record.exception'

export interface VerifiedSubscriptionEvent {
  provider: string
  providerEventId: string
  eventType: string
  occurredAt: Date
  providerSubscriptionId?: string
  providerPaymentId?: string
  /** Order associated with a one-time purchase, when supplied by the provider. */
  providerOrderId?: string
  providerInvoiceId?: string
}

export interface SubscriptionWebhookDetails extends VerifiedSubscriptionEvent {
  status: WebhookStatus
  receivedAt: Date
}

/** Provider-level inbox record with the verified references needed for reconciliation. */
export class SubscriptionWebhook extends BaseEntity<string> {
  private constructor(
    id: string,
    private readonly record: SubscriptionWebhookDetails
  ) {
    super(id)
  }

  get details(): Readonly<SubscriptionWebhookDetails> {
    return structuredClone(this.record)
  }

  static receive(event: VerifiedSubscriptionEvent): SubscriptionWebhook {
    return this.reconstitute(UuidUtil.generate(), {
      ...event,
      status: WebhookStatus.PENDING,
      receivedAt: new Date(),
    })
  }

  static reconstitute(
    id: string,
    details: SubscriptionWebhookDetails
  ): SubscriptionWebhook {
    if (
      !UuidUtil.isValid(id) ||
      !details.provider.trim() ||
      !details.providerEventId.trim() ||
      !details.eventType.trim()
    ) {
      throw new InvalidBillingRecordException(
        'A valid webhook ID, provider, event ID and event type are required'
      )
    }
    if (
      !Object.values(WebhookStatus).includes(details.status) ||
      !Number.isFinite(details.occurredAt.getTime()) ||
      !Number.isFinite(details.receivedAt.getTime())
    ) {
      throw new InvalidBillingRecordException('Invalid webhook status or dates')
    }
    return new SubscriptionWebhook(id, structuredClone(details))
  }
}
