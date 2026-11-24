import { WorkspaceId } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import { CommentReaction } from '../../../../domain/entities/comment-reaction.entity'
import { CommentId } from '../../../../domain/value-objects/comment-id.vo'
import { CommentReactionId } from '../../../../domain/value-objects/comment-reaction-id.vo'
import {
  CommentReactionDocument,
  CommentReactionModel,
} from '../schemas/comment-reaction.schema'

/** Maps persisted reactions without coupling domain entities to Mongoose. */
export class CommentReactionMapper {
  static toDomain(document: CommentReactionDocument): CommentReaction {
    return CommentReaction.reconstitute({
      id: CommentReactionId.fromString(document.id),
      workspaceId: WorkspaceId.fromString(document.workspaceId),
      commentId: CommentId.fromString(document.commentId),
      userId: UserId.fromString(document.userId),
      emoji: document.emoji,
      createdAt: document.createdAt,
    })
  }

  static toPersistence(reaction: CommentReaction): CommentReactionModel {
    return {
      id: reaction.id.value,
      workspaceId: reaction.workspaceId.value,
      commentId: reaction.commentId.value,
      userId: reaction.userId.value,
      emoji: reaction.emoji,
      createdAt: reaction.createdAt,
    }
  }
}
