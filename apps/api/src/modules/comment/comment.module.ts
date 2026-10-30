import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import {
  COMMENT_QUERY_REPOSITORY,
  COMMENT_REACTION_REPOSITORY,
  COMMENT_REPOSITORY,
} from './application'
import { MongoCommentQueryRepository } from './infrastructure/persistance/mongoose/repositories/mongo-comment-query.repository'
import { MongoCommentReactionRepository } from './infrastructure/persistance/mongoose/repositories/mongo-comment-reaction.repository'
import { MongoCommentRepository } from './infrastructure/persistance/mongoose/repositories/mongo-comment.repository'
import {
  CommentReactionModel,
  CommentReactionSchema,
} from './infrastructure/persistance/mongoose/schemas/comment-reaction.schema'
import {
  CommentModel,
  CommentSchema,
} from './infrastructure/persistance/mongoose/schemas/comment.schema'

/**
 * Registers the comment and reaction persistence adapters and exposes
 * their application-layer repository tokens for dependency injection.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CommentModel.name, schema: CommentSchema },
      { name: CommentReactionModel.name, schema: CommentReactionSchema },
    ]),
  ],
  providers: [
    { provide: COMMENT_REPOSITORY, useClass: MongoCommentRepository },
    {
      provide: COMMENT_QUERY_REPOSITORY,
      useClass: MongoCommentQueryRepository,
    },
    {
      provide: COMMENT_REACTION_REPOSITORY,
      useClass: MongoCommentReactionRepository,
    },
  ],
  exports: [
    COMMENT_REPOSITORY,
    COMMENT_QUERY_REPOSITORY,
    COMMENT_REACTION_REPOSITORY,
  ],
})
export class CommentModule {}
