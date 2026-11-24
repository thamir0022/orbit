import { HttpStatus } from '@nestjs/common'
import { DomainException } from '@/shared/domain'

/** Represents a comment business-rule violation with an application error code. */
export class CommentDomainException extends DomainException {
  constructor(
    code: string,
    message: string,
    statusCode: HttpStatus = HttpStatus.BAD_REQUEST
  ) {
    super({ code, message, statusCode })
  }
}
