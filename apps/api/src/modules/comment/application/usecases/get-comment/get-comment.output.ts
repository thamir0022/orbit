import type { CommentReadModel } from '../../models/comment-read.model'

/** Response containing the requested comment. */
export interface GetCommentOutput {
  readonly comment: CommentReadModel
}
