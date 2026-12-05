import { model, Types } from 'mongoose'
import { SubscriptionPayment } from '../../../domain/entities/subscription-payment.entity'
import { SubscriptionWebhook } from '../../../domain/entities/subscription-webhook.entity'
import {
  PaymentStatus,
  WebhookStatus,
} from '../../../domain/enums/payment-record.enum'
import { SubscriptionPaymentMapper } from './subscription-payment.mapper'
import { SubscriptionWebhookMapper } from './subscription-webhook.mapper'
import {
  SubscriptionPaymentModel,
  SubscriptionPaymentSchema,
} from '../schemas/subscription-payment.schema'
import {
  SubscriptionWebhookModel,
  SubscriptionWebhookSchema,
} from '../schemas/subscription-webhook.schema'

const workspaceId = '01934567-8901-7000-8000-000000000001'
const subscriptionId = '01934567-8901-7000-8000-000000000002'
const paymentInput = {
  workspaceId,
  subscriptionId,
  provider: 'razorpay',
  providerPaymentId: 'pay_1',
  providerInvoiceId: 'inv_1',
  status: PaymentStatus.SUCCEEDED,
  amountMinor: 49900,
  currency: 'INR',
  occurredAt: new Date('2026-12-01T12:00:00Z'),
}

describe('Subscription billing records', () => {
  const Payments = model<SubscriptionPaymentModel>(
    'SubscriptionPaymentSpec',
    SubscriptionPaymentSchema
  )
  const Webhooks = model<SubscriptionWebhookModel>(
    'SubscriptionWebhookSpec',
    SubscriptionWebhookSchema
  )

  it.each([-1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid minor-unit amount %p',
    (amountMinor) => {
      expect(() =>
        SubscriptionPayment.create({ ...paymentInput, amountMinor })
      ).toThrow()
    }
  )

  it('restores the payment, invoice and workspace references for billing history', () => {
    const payment = SubscriptionPayment.create(paymentInput)
    const row = Payments.hydrate({
      ...SubscriptionPaymentMapper.toPersistence(payment),
      id: new Types.UUID(payment.id),
      workspaceId: new Types.UUID(workspaceId),
      subscriptionId: new Types.UUID(subscriptionId),
    })
    expect(SubscriptionPaymentMapper.toDomain(row).details).toEqual(
      paymentInput
    )
  })

  it('restores a verified event as pending with the references needed to reconcile it', () => {
    const event = SubscriptionWebhook.receive({
      provider: 'razorpay',
      providerEventId: 'evt_1',
      eventType: 'subscription.charged',
      providerSubscriptionId: 'sub_1',
      providerPaymentId: 'pay_1',
      occurredAt: paymentInput.occurredAt,
    })
    const row = new Webhooks(SubscriptionWebhookMapper.toPersistence(event))
    const restored = SubscriptionWebhookMapper.toDomain(row)
    expect(restored.id).toBe(event.id)
    expect(restored.details).toMatchObject({
      providerEventId: 'evt_1',
      eventType: 'subscription.charged',
      status: WebhookStatus.PENDING,
      providerSubscriptionId: 'sub_1',
      providerPaymentId: 'pay_1',
      occurredAt: paymentInput.occurredAt,
    })
  })

  it('requires a stable provider event ID for deduplication', () => {
    expect(() =>
      SubscriptionWebhook.receive({
        provider: 'razorpay',
        providerEventId: ' ',
        eventType: 'payment.failed',
        occurredAt: new Date(),
      })
    ).toThrow()
  })

  it('preserves verified timestamps when caller-owned dates are modified', () => {
    const occurredAt = new Date('2026-12-01T12:00:00Z')
    const payment = SubscriptionPayment.create({ ...paymentInput, occurredAt })
    const event = SubscriptionWebhook.receive({
      provider: 'razorpay',
      providerEventId: 'evt_2',
      eventType: 'payment.captured',
      occurredAt,
    })
    const receivedTime = event.details.receivedAt.getTime()
    occurredAt.setTime(0)
    payment.details.occurredAt.setTime(1)
    event.details.occurredAt.setTime(2)
    event.details.receivedAt.setTime(3)
    expect(SubscriptionPaymentMapper.toPersistence(payment).occurredAt).toEqual(
      paymentInput.occurredAt
    )
    expect(SubscriptionWebhookMapper.toPersistence(event)).toMatchObject({
      occurredAt: paymentInput.occurredAt,
      receivedAt: new Date(receivedTime),
    })
  })
})
