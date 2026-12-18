import type { VerifiedSubscriptionEvent } from '../domain/entities/subscription-webhook.entity'

/** Identifies the gateway adapter selected by the subscription module. */
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY')

/** Merchant-approved recurring terms snapshotted for the workspace's purchase. */
export interface RecurringPurchaseTerms {
  purchaseId: string
  planReference: string
  interval: 'monthly' | 'annual'
  amountMinor: number
  cycles: number
}

/** Operations Orbit needs to authenticate gateway callbacks and reconcile events. */
export interface IPaymentGateway {
  /** Opens an authorization for a fixed schedule after verifying the provider plan. */
  createRecurringSubscription(terms: RecurringPurchaseTerms): Promise<string>
  /** Creates an INR order for a previously recorded Orbit purchase. */
  createOrder(purchaseId: string, amountMinor: number): Promise<string>
  /** Checks the gateway's authoritative payment record against the original purchase. */
  isOrderPaymentCaptured(
    orderId: string,
    paymentId: string,
    amountMinor: number
  ): Promise<boolean>
  /** Checks the proof against a checkout reference previously persisted by Orbit. */
  verifyCheckout(
    kind: 'order' | 'subscription',
    storedReference: string,
    paymentId: string,
    signature: string
  ): boolean
  /** Authenticates and translates a delivery into the references Orbit persists. */
  readWebhook(
    body: Buffer,
    signature: string,
    eventId: string
  ): VerifiedSubscriptionEvent
}
