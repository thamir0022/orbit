import type { CommentTargetType } from '../../../domain/enums/comment-target-type.enum'

/** Input for retrieving a resource's paginated root comments. */
export interface GetCommentsInput {
  readonly workspaceId: string
  readonly actorId: string
  readonly targetType: CommentTargetType
  readonly targetId: string
  readonly limit?: number
  readonly cursor?: string
}
