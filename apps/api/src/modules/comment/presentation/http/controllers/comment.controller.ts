import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import type { AuthContext } from '@/shared/domain/types'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import { ResponseMessage } from '@/shared/presentation/decorators/response-message.decorator'

import {
  CREATE_COMMENT_USE_CASE,
  type ICreateCommentUseCase,
} from '../../../application/usecases/create-comment'
import {
  UPDATE_COMMENT_USE_CASE,
  type IUpdateCommentUseCase,
} from '../../../application/usecases/update-comment'
import {
  DELETE_COMMENT_USE_CASE,
  type IDeleteCommentUseCase,
} from '../../../application/usecases/delete-comment'
import {
  GET_COMMENTS_USE_CASE,
  type IGetCommentsUseCase,
} from '../../../application/usecases/get-comments'
import {
  GET_COMMENT_USE_CASE,
  type IGetCommentUseCase,
} from '../../../application/usecases/get-comment'
import {
  GET_COMMENT_REPLIES_USE_CASE,
  type IGetCommentRepliesUseCase,
} from '../../../application/usecases/get-comment-replies'

import type { CreateCommentOutput } from '../../../application/usecases/create-comment/create-comment.output'
import type { UpdateCommentOutput } from '../../../application/usecases/update-comment/update-comment.output'
import type { GetCommentsOutput } from '../../../application/usecases/get-comments/get-comments.output'
import type { GetCommentOutput } from '../../../application/usecases/get-comment/get-comment.output'
import type { GetCommentRepliesOutput } from '../../../application/usecases/get-comment-replies/get-comment-replies.output'

import { CreateCommentRequest } from '../dtos/requests/create-comment.request'
import { UpdateCommentRequest } from '../dtos/requests/update-comment.request'
import { CommentPageQuery } from '../dtos/requests/comment-page.query'
import { GetCommentsQuery } from '../dtos/requests/get-comments.query'

/** Exposes authenticated comment mutation and read endpoints. */
@ApiTags('Comments')
@Controller('comments')
export class CommentController {
  constructor(
    @Inject(CREATE_COMMENT_USE_CASE)
    private readonly createCommentUseCase: ICreateCommentUseCase,

    @Inject(UPDATE_COMMENT_USE_CASE)
    private readonly updateCommentUseCase: IUpdateCommentUseCase,

    @Inject(DELETE_COMMENT_USE_CASE)
    private readonly deleteCommentUseCase: IDeleteCommentUseCase,

    @Inject(GET_COMMENTS_USE_CASE)
    private readonly getCommentsUseCase: IGetCommentsUseCase,

    @Inject(GET_COMMENT_USE_CASE)
    private readonly getCommentUseCase: IGetCommentUseCase,

    @Inject(GET_COMMENT_REPLIES_USE_CASE)
    private readonly getCommentRepliesUseCase: IGetCommentRepliesUseCase
  ) {}

  @Post()
  @ResponseMessage('Comment created successfully')
  async createComment(
    @CurrentAuth() auth: AuthContext,
    @Body() request: CreateCommentRequest
  ): Promise<CreateCommentOutput> {
    return this.createCommentUseCase.execute({
      workspaceId: this.getWorkspaceId(auth),
      actorId: auth.userId,
      targetType: request.targetType,
      targetId: request.targetId,
      parentId: request.parentId,
      content: request.content,
    })
  }

  /** Retrieves paginated root comments for a Work Item or Project. */
  @Get()
  @ResponseMessage('Comments fetched successfully')
  async getComments(
    @CurrentAuth() auth: AuthContext,
    @Query() query: GetCommentsQuery
  ): Promise<GetCommentsOutput> {
    return this.getCommentsUseCase.execute({
      workspaceId: this.getWorkspaceId(auth),
      actorId: auth.userId,
      targetType: query.targetType,
      targetId: query.targetId,
      limit: query.limit,
      cursor: query.cursor,
    })
  }

  /** Retrieves replies for a root comment, including deleted tombstones. */
  @Get(':commentId/replies')
  @ResponseMessage('Comment replies fetched successfully')
  async getCommentReplies(
    @CurrentAuth() auth: AuthContext,
    @Param('commentId', new ParseUUIDPipe({ version: 'all' }))
    commentId: string,
    @Query() query: CommentPageQuery
  ): Promise<GetCommentRepliesOutput> {
    return this.getCommentRepliesUseCase.execute({
      workspaceId: this.getWorkspaceId(auth),
      actorId: auth.userId,
      commentId,
      limit: query.limit,
      cursor: query.cursor,
    })
  }

  /** Retrieves one comment by its stable UUID. */
  @Get(':commentId')
  @ResponseMessage('Comment fetched successfully')
  async getComment(
    @CurrentAuth() auth: AuthContext,
    @Param('commentId', new ParseUUIDPipe({ version: 'all' }))
    commentId: string
  ): Promise<GetCommentOutput> {
    return this.getCommentUseCase.execute({
      workspaceId: this.getWorkspaceId(auth),
      actorId: auth.userId,
      commentId,
    })
  }

  @Patch(':commentId')
  @ResponseMessage('Comment updated successfully')
  async updateComment(
    @CurrentAuth() auth: AuthContext,
    @Param('commentId', new ParseUUIDPipe({ version: 'all' }))
    commentId: string,
    @Body() request: UpdateCommentRequest
  ): Promise<UpdateCommentOutput> {
    return this.updateCommentUseCase.execute({
      workspaceId: this.getWorkspaceId(auth),
      actorId: auth.userId,
      commentId,
      revision: request.revision,
      content: request.content,
    })
  }

  @Delete(':commentId')
  @ResponseMessage('Comment deleted successfully')
  async deleteComment(
    @CurrentAuth() auth: AuthContext,
    @Param('commentId', new ParseUUIDPipe({ version: 'all' }))
    commentId: string
  ): Promise<void> {
    await this.deleteCommentUseCase.execute({
      workspaceId: this.getWorkspaceId(auth),
      actorId: auth.userId,
      commentId,
    })
  }

  private getWorkspaceId(auth: AuthContext): string {
    if (!auth.workspaceId) {
      throw new ForbiddenException('An active workspace is required')
    }

    return auth.workspaceId
  }
}
