import type { ITransactionOptions } from '@/shared/application'
import type { SubscriptionWebhook } from '../../domain/entities/subscription-webhook.entity'
import type { WebhookStatus } from '../../domain/enums/payment-record.enum'

export const SUBSCRIPTION_WEBHOOK_REPOSITORY = Symbol(
  'SUBSCRIPTION_WEBHOOK_REPOSITORY'
)

/** Stores verified events before a workspace is resolved from a provider reference. */
export interface ISubscriptionWebhookRepository {
  /** A duplicate delivery returns the original record, including its processing status. */
  record(
    event: SubscriptionWebhook,
    options?: ITransactionOptions
  ): Promise<SubscriptionWebhook>
  /** A processed event is terminal, including when a stale worker reports failure. */
  finish(
    provider: string,
    providerEventId: string,
    status: WebhookStatus.PROCESSED | WebhookStatus.FAILED,
    options?: ITransactionOptions
  ): Promise<boolean>
}
