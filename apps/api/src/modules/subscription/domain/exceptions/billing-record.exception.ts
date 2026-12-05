import { DomainException } from '@/shared/domain/exceptions/domain.exception'

/** A payment or webhook cannot be recorded with the supplied identifiers or values. */
export class InvalidBillingRecordException extends DomainException {
  constructor(message: string) {
    super({ code: 'INVALID_BILLING_RECORD', message })
  }
}
