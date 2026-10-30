import type { UserId } from '@/modules/user/domain'
import type { WorkspaceId } from '@/modules/workspace/domain'
import type { ITransactionOptions } from '@/shared/application'
import type { CommentReaction } from '../../domain/entities/comment-reaction.entity'
import type { CommentId } from '../../domain/value-objects/comment-id.vo'

export const COMMENT_REACTION_REPOSITORY = Symbol('COMMENT_REACTION_REPOSITORY')

/** Defines tenant-scoped reaction persistence with idempotent additions. */
export interface ICommentReactionRepository {
  add(reaction: CommentReaction, options?: ITransactionOptions): Promise<void>

  remove(
    workspaceId: WorkspaceId,
    commentId: CommentId,
    userId: UserId,
    emoji: string,
    options?: ITransactionOptions
  ): Promise<void>

  removeAllForComment(
    workspaceId: WorkspaceId,
    commentId: CommentId,
    options?: ITransactionOptions
  ): Promise<void>

  findByCommentIds(
    workspaceId: WorkspaceId,
    commentIds: readonly CommentId[],
    options?: ITransactionOptions
  ): Promise<CommentReaction[]>
}
