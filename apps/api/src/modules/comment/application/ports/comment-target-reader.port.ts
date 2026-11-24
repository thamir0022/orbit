import type { WorkspaceId } from '@/modules/workspace/domain'
import type { CommentTarget } from '../../domain/value-objects/comment-target.vo'

export const COMMENT_TARGET_READER = Symbol('COMMENT_TARGET_READER')

/**
 * Defines tenant-scoped resource existence checks for comments.
 * Additional resource visibility rules can be implemented by the adapter.
 */
export interface ICommentTargetReader {
  exists(workspaceId: WorkspaceId, target: CommentTarget): Promise<boolean>
}
