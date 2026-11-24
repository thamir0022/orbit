import { Inject, Injectable } from '@nestjs/common'

import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'

import { CommentTarget } from '../../../domain/value-objects/comment-target.vo'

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

import type { GetCommentsInput } from './get-comments.input'
import type { GetCommentsOutput } from './get-comments.output'
import type { IGetCommentsUseCase } from './get-comments.interface'

/**
 * Retrieves paginated root comments for an authorized resource.
 * Uses keyset pagination and batched read-model enrichment.
 */
@Injectable()
export class GetCommentsUseCase implements IGetCommentsUseCase {
  constructor(
    @Inject(COMMENT_QUERY_REPOSITORY)
    private readonly commentQueryRepository: ICommentQueryRepository,

    @Inject(COMMENT_ACCESS_SERVICE)
    private readonly accessService: ICommentAccessService
  ) {}

  async execute(input: GetCommentsInput): Promise<GetCommentsOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const actorId = UserId.create(input.actorId)
    const target = CommentTarget.create(input.targetType, input.targetId)

    const limit = resolveCommentPageLimit(input.limit)
    const cursor = decodeCommentCursor(input.cursor)

    await this.accessService.assertCanComment(workspaceId, actorId, target)

    // Fetch one additional record to determine whether another page exists.
    const [results, totalCount] = await Promise.all([
      this.commentQueryRepository.findRoots(
        workspaceId,
        target,
        limit + 1,
        cursor
      ),
      this.commentQueryRepository.countActive(workspaceId, target),
    ])

    const hasMore = results.length > limit
    const page = results.slice(0, limit)

    const comments = await this.commentQueryRepository.findReadModels(
      workspaceId,
      page,
      actorId
    )

    return {
      comments,
      totalCount,
      hasMore,
      nextCursor:
        hasMore && page.length > 0
          ? encodeCommentCursor(page[page.length - 1])
          : null,
    }
  }
}
