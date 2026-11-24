import type { CommentReadModel } from '../../models/comment-read.model'

/** Paginated replies with forward navigation metadata. */
export interface GetCommentRepliesOutput {
  readonly replies: readonly CommentReadModel[]
  readonly nextCursor: string | null
  readonly hasMore: boolean
}
