import type { CommentContentDocument } from '../../../domain/interfaces/comment-content.interface'

/** Defines the input for updating an existing comment. */
export interface UpdateCommentInput {
  readonly workspaceId: string
  readonly actorId: string
  readonly commentId: string
  readonly revision: number
  readonly content: CommentContentDocument
}
