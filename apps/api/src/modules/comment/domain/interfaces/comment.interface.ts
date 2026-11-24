import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { CommentId } from '../value-objects/comment-id.vo'
import { CommentContent } from '../value-objects/comment-content.vo'
import { CommentTarget } from '../value-objects/comment-target.vo'
import type { CommentContentDocument } from './comment-content.interface'

/** Captures the complete state required to reconstitute a comment aggregate. */
export interface CommentProps {
  readonly id: CommentId
  readonly workspaceId: WorkspaceId
  readonly target: CommentTarget
  readonly authorId: UserId
  readonly parentId: CommentId | null
  readonly content: CommentContent | null
  readonly revision: number
  readonly editedAt: Date | null
  readonly resolvedAt: Date | null
  readonly resolvedBy: UserId | null
  readonly resolutionCommentId: CommentId | null
  readonly deletedAt: Date | null
  readonly deletedBy: UserId | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

/** Input for creating a new root comment on a target resource. */
export interface CreateCommentProps {
  readonly workspaceId: string
  readonly target: CommentTarget
  readonly authorId: string
  readonly content: CommentContentDocument
}

/** Input for creating a reply beneath an existing root comment. */
export interface CreateReplyProps {
  readonly authorId: string
  readonly content: CommentContentDocument
}
