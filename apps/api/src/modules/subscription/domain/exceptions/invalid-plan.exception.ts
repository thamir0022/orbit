import { DomainException } from '@/shared/domain/exceptions/domain.exception'

/** A plan cannot be published with inconsistent billing or entitlement terms. */
export class InvalidPlanException extends DomainException {
  constructor(message: string) {
    super({ code: 'SUBSCRIPTION_PLAN_INVALID', message })
  }
}
