import type { CommentResponse } from '../../models/comment-response.model'

/** Represents the updated comment. */
export interface UpdateCommentOutput {
  readonly comment: CommentResponse
}
