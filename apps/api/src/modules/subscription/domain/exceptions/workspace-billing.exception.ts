import { DomainException } from '@/shared/domain/exceptions/domain.exception'

/** Reports invalid subscription terms or workspace accounting data. */
export class WorkspaceBillingException extends DomainException {
  constructor(message: string) {
    super({ code: 'INVALID_WORKSPACE_BILLING_RECORD', message })
  }
}
