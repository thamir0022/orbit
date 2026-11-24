import type { CommentTargetType } from '../../../domain/enums/comment-target-type.enum'
import type { CommentContentDocument } from '../../../domain/interfaces/comment-content.interface'

/** Defines the input for creating a root comment or reply. */
export interface CreateCommentInput {
  readonly workspaceId: string
  readonly actorId: string
  readonly targetType: CommentTargetType
  readonly targetId: string
  readonly parentId?: string
  readonly content: CommentContentDocument
}
