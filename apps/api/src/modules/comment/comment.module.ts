import { SubscriptionCoreModule } from '@/modules/subscription/subscription-core.module'
import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'

import { WorkspaceModule } from '@/modules/workspace/workspace.module'

import {
  UserModel,
  UserSchema,
} from '@/modules/user/infrastructure/persistence/schema/user.schema'
import {
  ProjectModel,
  ProjectSchema,
} from '@/modules/project/infrastructure/persistance/mongoose/schemas/project.schema'
import {
  WorkItemModel,
  WorkItemSchema,
} from '@/modules/workitem/infrastructure/persistance/mongoose/schemas/work-item.schema'

import {
  COMMENT_REPOSITORY,
  COMMENT_QUERY_REPOSITORY,
  COMMENT_REACTION_REPOSITORY,
} from './application/ports'
import { COMMENT_TARGET_READER } from './application/ports/comment-target-reader.port'
import {
  COMMENT_ACCESS_SERVICE,
  CommentAccessService,
} from './application/services/comment-access.service'

import {
  CREATE_COMMENT_USE_CASE,
  CreateCommentUseCase,
} from './application/usecases/create-comment'
import {
  UPDATE_COMMENT_USE_CASE,
  UpdateCommentUseCase,
} from './application/usecases/update-comment'
import {
  DELETE_COMMENT_USE_CASE,
  DeleteCommentUseCase,
} from './application/usecases/delete-comment'

import {
  GET_COMMENTS_USE_CASE,
  GetCommentsUseCase,
} from './application/usecases/get-comments'
import {
  GET_COMMENT_USE_CASE,
  GetCommentUseCase,
} from './application/usecases/get-comment'
import {
  GET_COMMENT_REPLIES_USE_CASE,
  GetCommentRepliesUseCase,
} from './application/usecases/get-comment-replies'

import { MongoCommentRepository } from './infrastructure/persistance/mongoose/repositories/mongo-comment.repository'
import { MongoCommentQueryRepository } from './infrastructure/persistance/mongoose/repositories/mongo-comment-query.repository'
import { MongoCommentReactionRepository } from './infrastructure/persistance/mongoose/repositories/mongo-comment-reaction.repository'
import { MongoCommentTargetReader } from './infrastructure/persistance/mongoose/repositories/mongo-comment-target-reader.repository'

import {
  CommentModel,
  CommentSchema,
} from './infrastructure/persistance/mongoose/schemas/comment.schema'
import {
  CommentReactionModel,
  CommentReactionSchema,
} from './infrastructure/persistance/mongoose/schemas/comment-reaction.schema'

import { CommentController } from './presentation/http/controllers/comment.controller'

/**
 * Registers comment persistence, resource authorization,
 * CRUD operations, and optimized read use cases.
 */
@Module({
  imports: [
    SubscriptionCoreModule,
    WorkspaceModule,

    MongooseModule.forFeature([
      {
        name: CommentModel.name,
        schema: CommentSchema,
      },
      {
        name: CommentReactionModel.name,
        schema: CommentReactionSchema,
      },
      {
        name: UserModel.name,
        schema: UserSchema,
      },
      {
        name: ProjectModel.name,
        schema: ProjectSchema,
      },
      {
        name: WorkItemModel.name,
        schema: WorkItemSchema,
      },
    ]),
  ],

  controllers: [CommentController],

  providers: [
    {
      provide: COMMENT_REPOSITORY,
      useClass: MongoCommentRepository,
    },
    {
      provide: COMMENT_QUERY_REPOSITORY,
      useClass: MongoCommentQueryRepository,
    },
    {
      provide: COMMENT_REACTION_REPOSITORY,
      useClass: MongoCommentReactionRepository,
    },
    {
      provide: COMMENT_TARGET_READER,
      useClass: MongoCommentTargetReader,
    },
    {
      provide: COMMENT_ACCESS_SERVICE,
      useClass: CommentAccessService,
    },
    {
      provide: CREATE_COMMENT_USE_CASE,
      useClass: CreateCommentUseCase,
    },
    {
      provide: UPDATE_COMMENT_USE_CASE,
      useClass: UpdateCommentUseCase,
    },
    {
      provide: DELETE_COMMENT_USE_CASE,
      useClass: DeleteCommentUseCase,
    },
    {
      provide: GET_COMMENTS_USE_CASE,
      useClass: GetCommentsUseCase,
    },
    {
      provide: GET_COMMENT_USE_CASE,
      useClass: GetCommentUseCase,
    },
    {
      provide: GET_COMMENT_REPLIES_USE_CASE,
      useClass: GetCommentRepliesUseCase,
    },
  ],

  exports: [
    COMMENT_REPOSITORY,
    COMMENT_QUERY_REPOSITORY,
    COMMENT_REACTION_REPOSITORY,
  ],
})
export class CommentModule {}
