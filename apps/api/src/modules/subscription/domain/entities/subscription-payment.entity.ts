import { BaseEntity } from '@/shared/domain/base-entity'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { PaymentStatus } from '../enums/payment-record.enum'
import { InvalidBillingRecordException } from '../exceptions/billing-record.exception'

export interface SubscriptionPaymentDetails {
  workspaceId: string
  subscriptionId: string
  provider: string
  providerPaymentId: string
  providerInvoiceId?: string
  status: PaymentStatus
  amountMinor: number
  currency: string
  occurredAt: Date
}

/** An immutable, confirmed payment attempt. Amounts are in minor currency units. */
export class SubscriptionPayment extends BaseEntity<string> {
  private constructor(
    id: string,
    private readonly record: SubscriptionPaymentDetails
  ) {
    super(id)
  }

  get details(): Readonly<SubscriptionPaymentDetails> {
    return structuredClone(this.record)
  }

  static create(details: SubscriptionPaymentDetails): SubscriptionPayment {
    return this.reconstitute(UuidUtil.generate(), details)
  }

  static reconstitute(
    id: string,
    details: SubscriptionPaymentDetails
  ): SubscriptionPayment {
    if (
      ![id, details.workspaceId, details.subscriptionId].every((value) =>
        UuidUtil.isValid(value)
      )
    ) {
      throw new InvalidBillingRecordException(
        'Invalid payment, workspace or subscription ID'
      )
    }
    if (
      !Number.isSafeInteger(details.amountMinor) ||
      details.amountMinor < 0 ||
      !/^[A-Z]{3}$/.test(details.currency)
    ) {
      throw new InvalidBillingRecordException(
        'A valid currency and a nonnegative integer payment amount are required'
      )
    }
    if (
      !details.provider.trim() ||
      !details.providerPaymentId.trim() ||
      details.providerInvoiceId?.trim() === ''
    ) {
      throw new InvalidBillingRecordException(
        'Invalid payment provider reference'
      )
    }
    if (
      !Object.values(PaymentStatus).includes(details.status) ||
      !Number.isFinite(details.occurredAt.getTime())
    ) {
      throw new InvalidBillingRecordException('Invalid payment status or date')
    }
    return new SubscriptionPayment(id, structuredClone(details))
  }
}
