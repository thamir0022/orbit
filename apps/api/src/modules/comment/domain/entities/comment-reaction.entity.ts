import { WorkspaceId } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import { BaseEntity } from '@/shared/domain'
import { CommentDomainException } from '../exceptions/comment-domain.exception'
import type {
  CommentReactionProps,
  CreateCommentReactionProps,
} from '../interfaces/comment-reaction.interface'
import { CommentId } from '../value-objects/comment-id.vo'
import { CommentReactionId } from '../value-objects/comment-reaction-id.vo'

/** Represents a single user's emoji reaction to a workspace comment. */
export class CommentReaction extends BaseEntity<CommentReactionId> {
  private readonly _workspaceId: WorkspaceId
  private readonly _commentId: CommentId
  private readonly _userId: UserId
  private readonly _emoji: string
  private readonly _createdAt: Date

  private constructor(props: CommentReactionProps) {
    super(props.id)
    this._workspaceId = props.workspaceId
    this._commentId = props.commentId
    this._userId = props.userId
    this._emoji = CommentReaction.normalizeEmoji(props.emoji)
    this._createdAt = new Date(props.createdAt)

    if (Number.isNaN(this._createdAt.getTime())) {
      throw new CommentDomainException(
        'COMMENT_REACTION_INVALID',
        'Invalid reaction date'
      )
    }
  }

  static create(props: CreateCommentReactionProps): CommentReaction {
    return new CommentReaction({
      id: CommentReactionId.create(),
      workspaceId: WorkspaceId.create(props.workspaceId),
      commentId: CommentId.create(props.commentId),
      userId: UserId.create(props.userId),
      emoji: props.emoji,
      createdAt: new Date(),
    })
  }

  static reconstitute(props: CommentReactionProps): CommentReaction {
    return new CommentReaction(props)
  }

  get id(): CommentReactionId {
    return this._id
  }
  get workspaceId(): WorkspaceId {
    return this._workspaceId
  }
  get commentId(): CommentId {
    return this._commentId
  }
  get userId(): UserId {
    return this._userId
  }
  get emoji(): string {
    return this._emoji
  }
  get createdAt(): Date {
    return new Date(this._createdAt)
  }

  /** Normalizes and validates exactly one emoji grapheme cluster. */
  static normalizeEmoji(input: string): string {
    if (typeof input !== 'string') {
      throw new CommentDomainException(
        'COMMENT_REACTION_INVALID',
        'Invalid reaction emoji'
      )
    }

    const emoji = input.trim().normalize('NFC')
    const clusters = Array.from(new Intl.Segmenter().segment(emoji))

    if (
      emoji.length > 32 ||
      clusters.length !== 1 ||
      !/\p{Extended_Pictographic}/u.test(emoji)
    ) {
      throw new CommentDomainException(
        'COMMENT_REACTION_INVALID',
        'Reaction must be a single emoji'
      )
    }

    return emoji
  }
}
