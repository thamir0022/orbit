import { HttpStatus, Inject, Injectable } from '@nestjs/common'

import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'

import { CommentDomainException } from '../../../domain/exceptions/comment-domain.exception'
import { CommentId } from '../../../domain/value-objects/comment-id.vo'

import {
  COMMENT_REPOSITORY,
  type ICommentRepository,
} from '../../ports/comment-repository.port'
import {
  COMMENT_QUERY_REPOSITORY,
  type ICommentQueryRepository,
} from '../../ports/comment-query-repository.port'
import {
  COMMENT_ACCESS_SERVICE,
  type ICommentAccessService,
} from '../../services/comment-access.service'
import {
  decodeCommentCursor,
  encodeCommentCursor,
  resolveCommentPageLimit,
} from '../../models/comment-pagination.model'

import type { GetCommentRepliesInput } from './get-comment-replies.input'
import type { GetCommentRepliesOutput } from './get-comment-replies.output'
import type { IGetCommentRepliesUseCase } from './get-comment-replies.interface'

/**
 * Retrieves replies for a root comment in chronological order.
 * Preserves existing replies even when the root is soft-deleted.
 */
@Injectable()
export class GetCommentRepliesUseCase implements IGetCommentRepliesUseCase {
  constructor(
    @Inject(COMMENT_REPOSITORY)
    private readonly commentRepository: ICommentRepository,

    @Inject(COMMENT_QUERY_REPOSITORY)
    private readonly commentQueryRepository: ICommentQueryRepository,

    @Inject(COMMENT_ACCESS_SERVICE)
    private readonly accessService: ICommentAccessService
  ) {}

  async execute(
    input: GetCommentRepliesInput
  ): Promise<GetCommentRepliesOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const actorId = UserId.create(input.actorId)
    const commentId = CommentId.create(input.commentId)

    const limit = resolveCommentPageLimit(input.limit)
    const cursor = decodeCommentCursor(input.cursor)

    const root = await this.commentRepository.findByWorkspaceIdAndId(
      workspaceId,
      commentId
    )

    if (!root) {
      throw new CommentDomainException(
        'COMMENT_NOT_FOUND',
        'Comment was not found',
        HttpStatus.NOT_FOUND
      )
    }

    await this.accessService.assertCanComment(workspaceId, actorId, root.target)

    if (!root.isRoot) {
      throw new CommentDomainException(
        'COMMENT_THREAD_INVALID',
        'Replies can only be retrieved for root comments',
        HttpStatus.BAD_REQUEST
      )
    }

    const results = await this.commentQueryRepository.findReplies(
      workspaceId,
      root.id,
      limit + 1,
      cursor
    )

    const hasMore = results.length > limit
    const page = results.slice(0, limit)

    const replies = await this.commentQueryRepository.findReadModels(
      workspaceId,
      page,
      actorId
    )

    return {
      replies,
      hasMore,
      nextCursor:
        hasMore && page.length > 0
          ? encodeCommentCursor(page[page.length - 1])
          : null,
    }
  }
}
