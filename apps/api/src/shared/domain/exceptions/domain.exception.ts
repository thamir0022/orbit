import { HttpStatus } from '@nestjs/common'

interface DomainExceptionProps {
  code: string
  message: string
  statusCode?: HttpStatus
  details?: Readonly<Record<string, string | number>>
}
/**
 * Base domain exception
 */
export class DomainException extends Error {
  public readonly code: string
  public readonly httpStatusCode: HttpStatus

  public readonly details?: Readonly<Record<string, string | number>>

  constructor({ code, message, statusCode, details }: DomainExceptionProps) {
    super(message)
    this.name = 'DomainException'
    this.code = code
    this.details = details
    this.httpStatusCode = statusCode ?? HttpStatus.BAD_REQUEST
  }
}
