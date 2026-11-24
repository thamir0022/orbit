import { ValueObject } from '@/shared/domain'
import { UuidUtil } from '@/shared/utils'
import { CommentDomainException } from '../exceptions/comment-domain.exception'

interface CommentIdProps {
  readonly value: string
}

/** Validates and encapsulates the stable UUID of a comment or reply. */
export class CommentId extends ValueObject<CommentIdProps> {
  private constructor(props: CommentIdProps) {
    super(props)
  }

  static create(id: string = UuidUtil.generate()): CommentId {
    if (!UuidUtil.isValid(id)) {
      throw new CommentDomainException(
        'COMMENT_ID_INVALID',
        'Invalid comment ID'
      )
    }

    return new CommentId({ value: id })
  }

  static fromString(id: string): CommentId {
    return CommentId.create(id)
  }

  get value(): string {
    return this.props.value
  }
}
