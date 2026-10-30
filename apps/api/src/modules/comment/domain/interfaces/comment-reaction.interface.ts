import { WorkspaceId } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import { CommentId } from '../value-objects/comment-id.vo'
import { CommentReactionId } from '../value-objects/comment-reaction-id.vo'

/** Captures the persisted state of a user-owned comment reaction. */
export interface CommentReactionProps {
  readonly id: CommentReactionId
  readonly workspaceId: WorkspaceId
  readonly commentId: CommentId
  readonly userId: UserId
  readonly emoji: string
  readonly createdAt: Date
}

/** Input for recording one user's emoji reaction. */
export interface CreateCommentReactionProps {
  readonly workspaceId: string
  readonly commentId: string
  readonly userId: string
  readonly emoji: string
}
