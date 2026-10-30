import type { WorkspaceId } from '@/modules/workspace/domain'
import type { ITransactionOptions } from '@/shared/application'
import type { Comment } from '../../domain/entities/comment.entity'
import type { CommentId } from '../../domain/value-objects/comment-id.vo'

export const COMMENT_REPOSITORY = Symbol('COMMENT_REPOSITORY')

/** Contract for tenant-scoped comment aggregate persistence and revision-safe writes. */
export interface ICommentRepository {
  findByWorkspaceIdAndId(
    workspaceId: WorkspaceId,
    commentId: CommentId,
    options?: ITransactionOptions
  ): Promise<Comment | null>

  create(comment: Comment, options?: ITransactionOptions): Promise<void>

  update(comment: Comment, options?: ITransactionOptions): Promise<void>
}
