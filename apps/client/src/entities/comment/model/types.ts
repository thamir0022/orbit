import type { JSONContent } from '@tiptap/core'

/** Resource types supported by Orbit's Comment API. */
export type CommentTargetType = 'work_item' | 'project'

/** Identifies the resource that owns a discussion. */
export interface CommentTarget {
  readonly type: CommentTargetType
  readonly id: string
}

/** Public user information attached to comments. */
export interface CommentAuthor {
  readonly id: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

/** Aggregated reaction returned by the API. */
export interface CommentReaction {
  readonly emoji: string
  readonly count: number
  readonly reacted: boolean
}

/** Comment read model returned by the backend. */
export interface Comment {
  readonly id: string
  readonly workspaceId: string
  readonly targetType: CommentTargetType
  readonly targetId: string
  readonly authorId: string
  readonly parentId: string | null
  readonly author: CommentAuthor
  readonly content: JSONContent | null
  readonly mentionedUserIds: readonly string[]
  readonly revision: number
  readonly editedAt: string | null
  readonly resolvedAt: string | null
  readonly resolvedBy: string | null
  readonly resolutionCommentId: string | null
  readonly deletedAt: string | null
  readonly deletedBy: string | null
  readonly createdAt: string
  readonly updatedAt: string
  readonly replyCount: number
  readonly reactions: readonly CommentReaction[]
}

/** Cursor-paginated comment results. */
export interface CommentPage {
  readonly totalCount: number
  readonly comments: Comment[]
  readonly nextCursor: string | null
  readonly hasMore: boolean
}

/** Cursor-paginated reply results. */
export interface CommentRepliesPage {
  readonly replies: Comment[]
  readonly nextCursor: string | null
  readonly hasMore: boolean
}

/** Input for creating a root comment or reply. */
export interface CreateCommentInput {
  readonly targetType: CommentTargetType
  readonly targetId: string
  readonly parentId?: string
  readonly content: JSONContent
}

/** Input for editing comment content with revision protection. */
export interface UpdateCommentInput {
  readonly commentId: string
  readonly revision: number
  readonly content: JSONContent
}

/** Query parameters for root comments and replies. */
export interface CommentPageParams {
  readonly cursor?: string
  readonly limit?: number
}
