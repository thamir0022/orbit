import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { WorkspaceId } from '@/modules/workspace/domain'
import { ITransactionOptions } from '@/shared/application'
import type {
  CommentPageCursor,
  ICommentQueryRepository,
} from '../../../../application/ports/comment-query-repository.port'
import { Comment } from '../../../../domain/entities/comment.entity'
import { CommentId } from '../../../../domain/value-objects/comment-id.vo'
import { CommentTarget } from '../../../../domain/value-objects/comment-target.vo'
import { CommentMapper } from '../mappers/comment.mapper'
import { CommentModel } from '../schemas/comment.schema'

/** Fetches paginated roots and replies without loading entire discussion trees. */
@Injectable()
export class MongoCommentQueryRepository implements ICommentQueryRepository {
  constructor(
    @InjectModel(CommentModel.name)
    private readonly commentModel: Model<CommentModel>
  ) {}

  /** Reads the newest root comments first using a stable cursor. */
  async findRoots(
    workspaceId: WorkspaceId,
    target: CommentTarget,
    limit: number,
    before?: CommentPageCursor,
    options?: ITransactionOptions
  ): Promise<Comment[]> {
    this.assertLimit(limit)

    const cursorFilter = before
      ? {
          $or: [
            { createdAt: { $lt: before.createdAt } },
            { createdAt: before.createdAt, id: { $lt: before.id.value } },
          ],
        }
      : {}

    const documents = await this.commentModel
      .find({
        workspaceId: workspaceId.value,
        targetType: target.type,
        targetId: target.id,
        parentId: null,
        ...cursorFilter,
      })
      .sort({ createdAt: -1, id: -1 })
      .limit(limit)
      .session(options?.session ?? null)
      .exec()

    return documents.map((document) => CommentMapper.toDomain(document))
  }

  /** Reads root-level replies in chronological order using a stable cursor. */
  async findReplies(
    workspaceId: WorkspaceId,
    parentId: CommentId,
    limit: number,
    after?: CommentPageCursor,
    options?: ITransactionOptions
  ): Promise<Comment[]> {
    this.assertLimit(limit)

    const cursorFilter = after
      ? {
          $or: [
            { createdAt: { $gt: after.createdAt } },
            { createdAt: after.createdAt, id: { $gt: after.id.value } },
          ],
        }
      : {}

    const documents = await this.commentModel
      .find({
        workspaceId: workspaceId.value,
        parentId: parentId.value,
        ...cursorFilter,
      })
      .sort({ createdAt: 1, id: 1 })
      .limit(limit)
      .session(options?.session ?? null)
      .exec()

    return documents.map((document) => CommentMapper.toDomain(document))
  }

  private assertLimit(limit: number): void {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError('Comment page limit must be between 1 and 100')
    }
  }
}
