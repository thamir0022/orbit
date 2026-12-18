import { createHmac, timingSafeEqual } from 'node:crypto'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import type { RazorpaySandboxCredentials } from '@/shared/infrastructure/config/validation/razorpay-sandbox.config'
import type {
  IPaymentGateway,
  RecurringPurchaseTerms,
} from '../../application/payment-gateway.port'
import type { VerifiedSubscriptionEvent } from '../../domain/entities/subscription-webhook.entity'

/** Narrows untrusted gateway JSON before reading its properties. */
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** Extracts a gateway identifier without retaining customer or instrument details. */
function reference(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value)
    ? value
    : undefined
}

/** Compares a fixed-size SHA-256 MAC against a strictly encoded signature. */
function authentic(
  body: Buffer | string,
  signature: string,
  secret: string
): boolean {
  if (!/^[a-f\d]{64}$/i.test(signature) || signature.length !== 64) return false
  const expected = createHmac('sha256', secret).update(body).digest()
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'))
}

/** Implements Razorpay Test Mode signature verification and event translation. */
export class RazorpaySandboxGateway implements IPaymentGateway {
  /** Accepts validated credentials, or null when sandbox billing is disabled. */
  constructor(private readonly credentials: RazorpaySandboxCredentials | null) {
    if (
      credentials &&
      (!credentials.keyId.startsWith('rzp_test_') ||
        !credentials.keySecret ||
        !credentials.webhookSecret ||
        credentials.keySecret === credentials.webhookSecret)
    ) {
      throw new Error('Invalid Razorpay sandbox credentials')
    }
  }

  /** Creates one test order and validates its price, currency and receipt before returning its ID. */
  async createOrder(purchaseId: string, amountMinor: number): Promise<string> {
    if (
      !reference(purchaseId) ||
      purchaseId.length > 40 ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0
    )
      throw new Error('Invalid prepaid order terms')
    const order = await this.request('orders', {
      amount: amountMinor,
      currency: 'INR',
      receipt: purchaseId,
    })
    const orderId = reference(order.id)
    if (
      order.entity !== 'order' ||
      !orderId?.startsWith('order_') ||
      order.receipt !== purchaseId ||
      order.amount !== amountMinor ||
      order.currency !== 'INR'
    )
      throw new Error('Unexpected sandbox order response')
    return orderId
  }

  /** Confirms the catalog price and interval against Razorpay before requesting customer authorization. */
  async createRecurringSubscription(
    terms: RecurringPurchaseTerms
  ): Promise<string> {
    const { planReference, interval, amountMinor, cycles, purchaseId } = terms
    if (
      !reference(planReference) ||
      !planReference.startsWith('plan_') ||
      !reference(purchaseId) ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0 ||
      !Number.isSafeInteger(cycles) ||
      cycles <= 0 ||
      cycles > (interval === 'annual' ? 100 : 1200)
    )
      throw new Error('Invalid recurring purchase terms')
    const plan = await this.request('plans/' + planReference)
    const item = record(plan.item)
    if (
      plan.entity !== 'plan' ||
      plan.id !== planReference ||
      plan.period !== (interval === 'annual' ? 'yearly' : 'monthly') ||
      plan.interval !== 1 ||
      item.amount !== amountMinor ||
      item.currency !== 'INR'
    ) {
      throw new DomainException({
        code: 'BILLING_PLAN_MISMATCH',
        message: 'Sandbox plan differs from the agreed purchase terms',
        statusCode: 409,
      })
    }
    const subscription = await this.request('subscriptions', {
      plan_id: planReference,
      total_count: cycles,
      quantity: 1,
      customer_notify: 1,
      notes: { purchase_id: purchaseId },
    })
    const id = reference(subscription.id)
    if (
      subscription.entity !== 'subscription' ||
      !id?.startsWith('sub_') ||
      subscription.plan_id !== planReference ||
      subscription.quantity !== 1 ||
      subscription.total_count !== cycles ||
      subscription.status !== 'created'
    )
      throw new Error('Unexpected sandbox subscription response')
    return id
  }

  /** Looks up the payment server-side before it can be used as proof of collection. */
  async isOrderPaymentCaptured(
    orderId: string,
    paymentId: string,
    amountMinor: number
  ): Promise<boolean> {
    if (
      !reference(paymentId) ||
      !paymentId.startsWith('pay_') ||
      !reference(orderId) ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0
    )
      return false
    const payment = await this.request('payments/' + paymentId)
    return (
      payment.entity === 'payment' &&
      payment.id === paymentId &&
      payment.order_id === orderId &&
      payment.amount === amountMinor &&
      payment.currency === 'INR' &&
      payment.status === 'captured'
    )
  }

  /** Sends one authenticated request to the fixed provider origin without following redirects or retrying a creation. */
  private async request(path: string, body?: Record<string, unknown>) {
    if (!this.credentials)
      throw new DomainException({
        code: 'BILLING_DISABLED',
        message: 'Sandbox billing is disabled',
        statusCode: 503,
      })
    const authorization = Buffer.from(
      this.credentials.keyId + ':' + this.credentials.keySecret
    ).toString('base64')
    try {
      const response = await fetch('https://api.razorpay.com/v1/' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: 'Basic ' + authorization,
          'Content-Type': 'application/json',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        body: body && JSON.stringify(body),
      })
      if (!response.ok) throw new Error('Gateway request failed')
      return record(await response.json())
    } catch {
      throw new DomainException({
        code: 'BILLING_GATEWAY_UNAVAILABLE',
        message: 'Unable to confirm the sandbox gateway result',
        statusCode: 502,
      })
    }
  }

  /** Uses the provider-prescribed field order for the selected Checkout flow. */
  verifyCheckout(
    kind: 'order' | 'subscription',
    storedReference: string,
    paymentId: string,
    signature: string
  ): boolean {
    if (
      !this.credentials ||
      !reference(storedReference) ||
      !reference(paymentId)
    )
      return false
    const message =
      kind === 'order'
        ? [storedReference, paymentId]
        : [paymentId, storedReference]
    return authentic(message.join('|'), signature, this.credentials.keySecret)
  }

  /** Verifies the original HTTP request bytes using the dedicated webhook secret. */
  verifyWebhook(body: Buffer, signature: string): boolean {
    return (
      !!this.credentials &&
      authentic(body, signature, this.credentials.webhookSecret)
    )
  }

  /** Accepts only signed deliveries and retains the references needed for reconciliation. */
  readWebhook(
    body: Buffer,
    signature: string,
    eventId: string
  ): VerifiedSubscriptionEvent {
    if (!this.credentials)
      throw new DomainException({
        code: 'BILLING_DISABLED',
        message: 'Sandbox billing is disabled',
        statusCode: 503,
      })
    if (!this.verifyWebhook(body, signature))
      throw new DomainException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Invalid webhook signature',
        statusCode: 401,
      })
    let event: Record<string, unknown>
    try {
      event = record(JSON.parse(body.toString('utf8')))
    } catch {
      event = {}
    }
    if (
      !reference(eventId) ||
      typeof event.event !== 'string' ||
      !/^[a-z_]+\.[a-z_]+$/.test(event.event) ||
      typeof event.created_at !== 'number' ||
      !Number.isSafeInteger(event.created_at) ||
      event.created_at <= 0
    ) {
      throw new DomainException({
        code: 'INVALID_WEBHOOK_EVENT',
        message: 'Invalid webhook event',
      })
    }
    const payload = record(event.payload)
    const payment = record(record(payload.payment).entity)
    const invoice = record(record(payload.invoice).entity)
    return {
      provider: 'razorpay_test',
      providerEventId: eventId,
      eventType: event.event,
      occurredAt: new Date(event.created_at * 1000),
      providerPaymentId: reference(payment.id) ?? reference(invoice.payment_id),
      providerOrderId:
        reference(record(record(payload.order).entity).id) ??
        reference(payment.order_id) ??
        reference(invoice.order_id),
      providerSubscriptionId:
        reference(record(record(payload.subscription).entity).id) ??
        reference(invoice.subscription_id),
      providerInvoiceId: reference(invoice.id) ?? reference(payment.invoice_id),
    }
  }
}
