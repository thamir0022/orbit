import type { CommentResponse } from '../../models/comment-response.model'

/** Represents the newly created comment. */
export interface CreateCommentOutput {
  readonly comment: CommentResponse
}
