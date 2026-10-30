import { ValueObject } from '@/shared/domain'
import { UuidUtil } from '@/shared/utils'
import { CommentDomainException } from '../exceptions/comment-domain.exception'

interface CommentReactionIdProps {
  readonly value: string
}

/** Validates and encapsulates the stable UUID of an emoji reaction. */
export class CommentReactionId extends ValueObject<CommentReactionIdProps> {
  private constructor(props: CommentReactionIdProps) {
    super(props)
  }

  static create(id: string = UuidUtil.generate()): CommentReactionId {
    if (!UuidUtil.isValid(id)) {
      throw new CommentDomainException(
        'COMMENT_REACTION_ID_INVALID',
        'Invalid comment reaction ID'
      )
    }

    return new CommentReactionId({ value: id })
  }

  static fromString(id: string): CommentReactionId {
    return CommentReactionId.create(id)
  }

  get value(): string {
    return this.props.value
  }
}
