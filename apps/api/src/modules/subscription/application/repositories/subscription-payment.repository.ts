import type { ITransactionOptions } from '@/shared/application'
import type { SubscriptionPayment } from '../../domain/entities/subscription-payment.entity'

export const SUBSCRIPTION_PAYMENT_REPOSITORY = Symbol(
  'SUBSCRIPTION_PAYMENT_REPOSITORY'
)

/** Persists provider-confirmed payment attempts and resolves them within their workspace. */
export interface ISubscriptionPaymentRepository {
  insert(
    payment: SubscriptionPayment,
    options?: ITransactionOptions
  ): Promise<void>
  findByProviderPaymentId(
    workspaceId: string,
    provider: string,
    providerPaymentId: string,
    options?: ITransactionOptions
  ): Promise<SubscriptionPayment | null>
}
