import type { WorkspaceId } from '@/modules/workspace/domain'
import type { ITransactionOptions } from '@/shared/application'
import type { Comment } from '../../domain/entities/comment.entity'
import type { CommentId } from '../../domain/value-objects/comment-id.vo'
import type { CommentTarget } from '../../domain/value-objects/comment-target.vo'
import { UserId } from '@/modules/user/domain'
import { CommentReadModel } from '../models/comment-read.model'

export const COMMENT_QUERY_REPOSITORY = Symbol('COMMENT_QUERY_REPOSITORY')

/** Identifies a pagination position using a timestamp and stable tie-breaker. */
export interface CommentPageCursor {
  readonly createdAt: Date
  readonly id: CommentId
}

/** Defines bounded comment feed and reply queries independently of writes. */
export interface ICommentQueryRepository {
  countActive(workspaceId: WorkspaceId, target: CommentTarget): Promise<number>

  findRoots(
    workspaceId: WorkspaceId,
    target: CommentTarget,
    limit: number,
    before?: CommentPageCursor,
    options?: ITransactionOptions
  ): Promise<Comment[]>

  findReplies(
    workspaceId: WorkspaceId,
    parentId: CommentId,
    limit: number,
    after?: CommentPageCursor,
    options?: ITransactionOptions
  ): Promise<Comment[]>

  /** Enriches a bounded set of comments without per-comment queries. */
  findReadModels(
    workspaceId: WorkspaceId,
    comments: readonly Comment[],
    viewerId: UserId
  ): Promise<CommentReadModel[]>
}
