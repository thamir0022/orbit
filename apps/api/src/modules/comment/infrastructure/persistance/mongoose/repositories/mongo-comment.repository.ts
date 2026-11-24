import { HttpStatus, Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { WorkspaceId } from '@/modules/workspace/domain'
import { ITransactionOptions } from '@/shared/application'
import type { ICommentRepository } from '../../../../application/ports/comment-repository.port'
import { Comment } from '../../../../domain/entities/comment.entity'
import { CommentDomainException } from '../../../../domain/exceptions/comment-domain.exception'
import { CommentId } from '../../../../domain/value-objects/comment-id.vo'
import { CommentMapper } from '../mappers/comment.mapper'
import { CommentModel } from '../schemas/comment.schema'

/** Persists comment aggregates with tenant scoping and revision-safe updates. */
@Injectable()
export class MongoCommentRepository implements ICommentRepository {
  constructor(
    @InjectModel(CommentModel.name)
    private readonly commentModel: Model<CommentModel>
  ) {}

  async findByWorkspaceIdAndId(
    workspaceId: WorkspaceId,
    commentId: CommentId,
    options?: ITransactionOptions
  ): Promise<Comment | null> {
    const document = await this.commentModel
      .findOne({ workspaceId: workspaceId.value, id: commentId.value })
      .session(options?.session ?? null)
      .exec()

    return document ? CommentMapper.toDomain(document) : null
  }

  async create(comment: Comment, options?: ITransactionOptions): Promise<void> {
    const document = new this.commentModel(CommentMapper.toPersistence(comment))

    await document.save({ session: options?.session })
  }

  // Match the previous revision to prevent stale edits from overwriting changes.
  /** Conditionally updates a comment only if its prior revision still matches. */
  async update(comment: Comment, options?: ITransactionOptions): Promise<void> {
    if (comment.revision < 2) {
      throw new CommentDomainException(
        'COMMENT_REVISION_INVALID',
        'Cannot update a comment without changes'
      )
    }

    const data = CommentMapper.toPersistence(comment)
    const result = await this.commentModel
      .updateOne(
        {
          id: data.id,
          workspaceId: data.workspaceId,
          targetType: data.targetType,
          targetId: data.targetId,
          revision: data.revision - 1,
        },
        {
          $set: {
            content: data.content,
            mentionedUserIds: data.mentionedUserIds,
            revision: data.revision,
            editedAt: data.editedAt,
            resolvedAt: data.resolvedAt,
            resolvedBy: data.resolvedBy,
            resolutionCommentId: data.resolutionCommentId,
            deletedAt: data.deletedAt,
            deletedBy: data.deletedBy,
            updatedAt: data.updatedAt,
          },
        },
        { session: options?.session, timestamps: false, runValidators: true }
      )
      .exec()

    if (result.matchedCount !== 1) {
      throw new CommentDomainException(
        'COMMENT_CONFLICT',
        'Comment changed or no longer exists; refresh before retrying',
        HttpStatus.CONFLICT
      )
    }
  }
}
