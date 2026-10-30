import { ValueObject } from '@/shared/domain'
import { UuidUtil } from '@/shared/utils'
import { CommentTargetType } from '../enums/comment-target-type.enum'
import { CommentDomainException } from '../exceptions/comment-domain.exception'

interface CommentTargetProps {
  readonly type: CommentTargetType
  readonly id: string
}

/**
 * Identifies the resource being discussed by its type and stable UUID.
 * Does not introduce an aggregate dependency on the target module.
 */
export class CommentTarget extends ValueObject<CommentTargetProps> {
  private constructor(props: CommentTargetProps) {
    super(props)
  }

  static create(type: CommentTargetType, id: string): CommentTarget {
    if (
      !Object.values(CommentTargetType).includes(type) ||
      !UuidUtil.isValid(id)
    ) {
      throw new CommentDomainException(
        'COMMENT_TARGET_INVALID',
        'A comment must reference a supported resource and a valid ID'
      )
    }

    return new CommentTarget({ type, id })
  }

  get type(): CommentTargetType {
    return this.props.type
  }

  get id(): string {
    return this.props.id
  }
}
