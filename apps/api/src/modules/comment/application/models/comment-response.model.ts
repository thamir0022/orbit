import { Comment } from '../../domain/entities/comment.entity'
import { CommentTargetType } from '../../domain/enums/comment-target-type.enum'
import type { CommentContentDocument } from '../../domain/interfaces/comment-content.interface'

/** Represents a comment exposed by the application layer. */
export interface CommentResponse {
  readonly id: string
  readonly workspaceId: string
  readonly targetType: CommentTargetType
  readonly targetId: string
  readonly authorId: string
  readonly parentId: string | null
  readonly content: CommentContentDocument | null
  readonly mentionedUserIds: readonly string[]
  readonly revision: number
  readonly editedAt: Date | null
  readonly resolvedAt: Date | null
  readonly resolvedBy: string | null
  readonly resolutionCommentId: string | null
  readonly deletedAt: Date | null
  readonly deletedBy: string | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

/** Defines the shared result returned by create and update operations. */
export interface CommentMutationResponse {
  readonly comment: CommentResponse
}

/** Converts a comment aggregate into a transport-independent response. */
export function toCommentResponse(comment: Comment): CommentResponse {
  return {
    id: comment.id.value,
    workspaceId: comment.workspaceId.value,
    targetType: comment.target.type,
    targetId: comment.target.id,
    authorId: comment.authorId.value,
    parentId: comment.parentId?.value ?? null,
    content: comment.content?.value ?? null,
    mentionedUserIds: [...comment.mentionedUserIds],
    revision: comment.revision,
    editedAt: comment.editedAt,
    resolvedAt: comment.resolvedAt,
    resolvedBy: comment.resolvedBy?.value ?? null,
    resolutionCommentId: comment.resolutionCommentId?.value ?? null,
    deletedAt: comment.deletedAt,
    deletedBy: comment.deletedBy?.value ?? null,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  }
}
