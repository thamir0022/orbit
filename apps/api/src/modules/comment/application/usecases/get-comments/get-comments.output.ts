import type { CommentReadModel } from '../../models/comment-read.model'

/** Paginated root comments with navigation metadata. */
export interface GetCommentsOutput {
  readonly totalCount: number
  readonly comments: readonly CommentReadModel[]
  readonly nextCursor: string | null
  readonly hasMore: boolean
}
