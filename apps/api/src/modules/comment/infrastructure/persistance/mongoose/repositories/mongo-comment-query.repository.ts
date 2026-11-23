import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'

import { UserId } from '@/modules/user/domain'
import { UserModel } from '@/modules/user/infrastructure/persistence/schema/user.schema'
import { WorkspaceId } from '@/modules/workspace/domain'
import type { ITransactionOptions } from '@/shared/application'

import type {
  CommentPageCursor,
  ICommentQueryRepository,
} from '../../../../application/ports/comment-query-repository.port'
import { toCommentResponse } from '../../../../application/models/comment-response.model'
import type {
  CommentReadModel,
  CommentReactionSummary,
} from '../../../../application/models/comment-read.model'

import { Comment } from '../../../../domain/entities/comment.entity'
import { CommentId } from '../../../../domain/value-objects/comment-id.vo'
import { CommentTarget } from '../../../../domain/value-objects/comment-target.vo'

import { CommentMapper } from '../mappers/comment.mapper'
import { CommentModel } from '../schemas/comment.schema'
import { CommentReactionModel } from '../schemas/comment-reaction.schema'

interface ReplyCountAggregation {
  readonly _id: Types.UUID
  readonly count: number
}

interface ReactionAggregation {
  readonly _id: {
    readonly commentId: Types.UUID
    readonly emoji: string
  }
  readonly count: number
  readonly reacted: number
}

/**
 * Implements paginated comment reads and optimized read projections.
 * Uses indexed queries and bounded batch aggregations.
 */
@Injectable()
export class MongoCommentQueryRepository implements ICommentQueryRepository {
  constructor(
    @InjectModel(CommentModel.name)
    private readonly commentModel: Model<CommentModel>,

    @InjectModel(CommentReactionModel.name)
    private readonly reactionModel: Model<CommentReactionModel>,

    @InjectModel(UserModel.name)
    private readonly userModel: Model<UserModel>
  ) {}

  countActive(
    workspaceId: WorkspaceId,
    target: CommentTarget
  ): Promise<number> {
    return this.commentModel
      .countDocuments({
        workspaceId: workspaceId.value,
        targetType: target.type,
        targetId: target.id,
        deletedAt: null,
      })
      .exec()
  }

  /** Retrieves root comments newest first using stable keyset pagination. */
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
            {
              createdAt: before.createdAt,
              id: { $lt: before.id.value },
            },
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

  /** Retrieves replies oldest first using stable forward pagination. */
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
            {
              createdAt: after.createdAt,
              id: { $gt: after.id.value },
            },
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

  /**
   * Enriches a comment page with authors, reply counts, and reactions.
   * All supporting data is fetched in batches rather than per comment.
   */
  async findReadModels(
    workspaceId: WorkspaceId,
    comments: readonly Comment[],
    viewerId: UserId
  ): Promise<CommentReadModel[]> {
    if (comments.length === 0) {
      return []
    }

    const commentIds = comments.map((comment) => comment.id.value)
    const authorIds = [
      ...new Set(comments.map((comment) => comment.authorId.value)),
    ]

    const rootIds = comments
      .filter((comment) => comment.isRoot)
      .map((comment) => comment.id.value)

    const workspaceUuid = new Types.UUID(workspaceId.value)
    const commentUuids = commentIds.map((id) => new Types.UUID(id))
    const rootUuids = rootIds.map((id) => new Types.UUID(id))
    const viewerUuid = new Types.UUID(viewerId.value)

    const [authors, replyCounts, reactionCounts] = await Promise.all([
      this.userModel
        .find({ id: { $in: authorIds } })
        .select('id displayName avatarUrl')
        .exec(),

      rootUuids.length > 0
        ? this.commentModel
            .aggregate<ReplyCountAggregation>([
              {
                $match: {
                  workspaceId: workspaceUuid,
                  parentId: { $in: rootUuids },
                },
              },
              {
                $group: {
                  _id: '$parentId',
                  count: { $sum: 1 },
                },
              },
            ])
            .exec()
        : Promise.resolve([] as ReplyCountAggregation[]),

      this.reactionModel
        .aggregate<ReactionAggregation>([
          {
            $match: {
              workspaceId: workspaceUuid,
              commentId: { $in: commentUuids },
            },
          },
          {
            $group: {
              _id: {
                commentId: '$commentId',
                emoji: '$emoji',
              },
              count: { $sum: 1 },
              reacted: {
                $max: {
                  $cond: [{ $eq: ['$userId', viewerUuid] }, 1, 0],
                },
              },
            },
          },
        ])
        .exec(),
    ])

    const authorMap = new Map(
      authors.map((user) => [
        String(user.id),
        {
          id: String(user.id),
          displayName: user.displayName,
          avatarUrl: user.avatarUrl ?? null,
        },
      ])
    )

    const replyCountMap = new Map(
      replyCounts.map((item) => [item._id.toString(), item.count])
    )

    const reactionMap = new Map<string, CommentReactionSummary[]>()

    for (const item of reactionCounts) {
      const commentId = item._id.commentId.toString()

      const reactions = reactionMap.get(commentId) ?? []

      reactions.push({
        emoji: item._id.emoji,
        count: item.count,
        reacted: item.reacted === 1,
      })

      reactionMap.set(commentId, reactions)
    }

    for (const reactions of reactionMap.values()) {
      reactions.sort(
        (a, b) => b.count - a.count || a.emoji.localeCompare(b.emoji)
      )
    }

    return comments.map((comment) => {
      const id = comment.id.value
      const authorId = comment.authorId.value

      return {
        ...toCommentResponse(comment),
        author: authorMap.get(authorId) ?? {
          id: authorId,
          displayName: 'Unknown member',
          avatarUrl: null,
        },
        replyCount: replyCountMap.get(id) ?? 0,
        reactions: reactionMap.get(id) ?? [],
      }
    })
  }

  private assertLimit(limit: number): void {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError('Comment query limit must be between 1 and 100')
    }
  }
}
