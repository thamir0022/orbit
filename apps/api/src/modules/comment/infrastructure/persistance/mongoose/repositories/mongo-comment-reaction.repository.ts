import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { ITransactionOptions } from '@/shared/application'
import type { ICommentReactionRepository } from '../../../../application/ports/comment-reaction-repository.port'
import { CommentReaction } from '../../../../domain/entities/comment-reaction.entity'
import { CommentId } from '../../../../domain/value-objects/comment-id.vo'
import { CommentReactionMapper } from '../mappers/comment-reaction.mapper'
import { CommentReactionModel } from '../schemas/comment-reaction.schema'

/** Persists reactions idempotently using MongoDB compound uniqueness. */
@Injectable()
export class MongoCommentReactionRepository implements ICommentReactionRepository {
  constructor(
    @InjectModel(CommentReactionModel.name)
    private readonly reactionModel: Model<CommentReactionModel>
  ) {}

  /** Ensures a reaction is stored only once per user, comment, and emoji. */
  async add(
    reaction: CommentReaction,
    options?: ITransactionOptions
  ): Promise<void> {
    const data = CommentReactionMapper.toPersistence(reaction)

    try {
      await this.reactionModel
        .updateOne(
          {
            workspaceId: data.workspaceId,
            commentId: data.commentId,
            userId: data.userId,
            emoji: data.emoji,
          },
          { $setOnInsert: data },
          { upsert: true, runValidators: true, session: options?.session }
        )
        .exec()
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) throw error

      // Only ignore a duplicate when the intended reaction actually exists.
      const existing = await this.reactionModel
        .exists({
          workspaceId: data.workspaceId,
          commentId: data.commentId,
          userId: data.userId,
          emoji: data.emoji,
        })
        .session(options?.session ?? null)
        .exec()

      if (!existing) throw error
    }
  }

  async remove(
    workspaceId: WorkspaceId,
    commentId: CommentId,
    userId: UserId,
    emoji: string,
    options?: ITransactionOptions
  ): Promise<void> {
    await this.reactionModel
      .deleteOne({
        workspaceId: workspaceId.value,
        commentId: commentId.value,
        userId: userId.value,
        emoji: CommentReaction.normalizeEmoji(emoji),
      })
      .session(options?.session ?? null)
      .exec()
  }

  async removeAllForComment(
    workspaceId: WorkspaceId,
    commentId: CommentId,
    options?: ITransactionOptions
  ): Promise<void> {
    await this.reactionModel
      .deleteMany({
        workspaceId: workspaceId.value,
        commentId: commentId.value,
      })
      .session(options?.session ?? null)
      .exec()
  }

  async findByCommentIds(
    workspaceId: WorkspaceId,
    commentIds: readonly CommentId[],
    options?: ITransactionOptions
  ): Promise<CommentReaction[]> {
    if (commentIds.length === 0) return []

    const documents = await this.reactionModel
      .find({
        workspaceId: workspaceId.value,
        commentId: { $in: commentIds.map((id) => id.value) },
      })
      .session(options?.session ?? null)
      .exec()

    return documents.map((document) => CommentReactionMapper.toDomain(document))
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    )
  }
}
