import { Inject, Injectable } from '@nestjs/common'
import { SubscriptionWebhook } from '../domain/entities/subscription-webhook.entity'
import { PAYMENT_GATEWAY, type IPaymentGateway } from './payment-gateway.port'
import {
  SUBSCRIPTION_WEBHOOK_REPOSITORY,
  type ISubscriptionWebhookRepository,
} from './repositories/subscription-webhook.repository'

/** Accepts a provider delivery only after authentication and durable inbox storage. */
@Injectable()
export class ReceivePaymentWebhook {
  /** Injects gateway and persistence ports so the use case is provider-independent. */
  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: IPaymentGateway,
    @Inject(SUBSCRIPTION_WEBHOOK_REPOSITORY)
    private readonly inbox: ISubscriptionWebhookRepository
  ) {}

  /** Preserves the first receipt of an event, including when delivery is retried. */
  async execute(
    body: Buffer,
    signature: string,
    eventId: string
  ): Promise<void> {
    const verified = this.gateway.readWebhook(body, signature, eventId)
    await this.inbox.record(SubscriptionWebhook.receive(verified))
  }
}
