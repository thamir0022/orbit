import type { CommentResponse } from './comment-response.model'

/** Public author summary included with comment read results. */
export interface CommentAuthorSummary {
  readonly id: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

/** Aggregated emoji reaction with the current user's reaction state. */
export interface CommentReactionSummary {
  readonly emoji: string
  readonly count: number
  readonly reacted: boolean
}

/** Enriched comment projection returned by comment read operations. */
export interface CommentReadModel extends CommentResponse {
  readonly author: CommentAuthorSummary
  readonly replyCount: number
  readonly reactions: readonly CommentReactionSummary[]
}
