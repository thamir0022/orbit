import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { Comment } from '../../../../domain/entities/comment.entity'
import { CommentContent } from '../../../../domain/value-objects/comment-content.vo'
import { CommentId } from '../../../../domain/value-objects/comment-id.vo'
import { CommentTarget } from '../../../../domain/value-objects/comment-target.vo'
import { CommentDocument, CommentModel } from '../schemas/comment.schema'

/** Maps persisted comment documents to and from domain aggregates. */
export class CommentMapper {
  static toDomain(document: CommentDocument): Comment {
    return Comment.reconstitute({
      id: CommentId.fromString(String(document.id)),
      workspaceId: WorkspaceId.fromString(String(document.workspaceId)),
      target: CommentTarget.create(
        document.targetType,
        String(document.targetId)
      ),
      authorId: UserId.fromString(String(document.authorId)),
      parentId: document.parentId
        ? CommentId.fromString(String(document.parentId))
        : null,
      content: document.content
        ? CommentContent.create(document.content)
        : null,
      revision: document.revision,
      editedAt: document.editedAt ?? null,
      resolvedAt: document.resolvedAt ?? null,
      resolvedBy: document.resolvedBy
        ? UserId.fromString(String(document.resolvedBy))
        : null,
      resolutionCommentId: document.resolutionCommentId
        ? CommentId.fromString(String(document.resolutionCommentId))
        : null,
      deletedAt: document.deletedAt ?? null,
      deletedBy: document.deletedBy
        ? UserId.fromString(String(document.deletedBy))
        : null,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    })
  }

  static toPersistence(comment: Comment): CommentModel {
    return {
      id: comment.id.value,
      workspaceId: comment.workspaceId.value,
      targetType: comment.target.type,
      targetId: comment.target.id,
      authorId: comment.authorId.value,
      parentId: comment.parentId?.value ?? null,
      content: comment.content?.value ?? null,
      mentionedUserIds: [...comment.mentionedUserIds],
      revision: comment.revision,
      editedAt: comment.editedAt,
      resolvedAt: comment.resolvedAt,
      resolvedBy: comment.resolvedBy?.value ?? null,
      resolutionCommentId: comment.resolutionCommentId?.value ?? null,
      deletedAt: comment.deletedAt,
      deletedBy: comment.deletedBy?.value ?? null,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    }
  }
}
