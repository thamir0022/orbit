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

import type { GetCommentInput } from './get-comment.input'
import type { GetCommentOutput } from './get-comment.output'
import type { IGetCommentUseCase } from './get-comment.interface'

/**
 * Retrieves one workspace-scoped comment with author and reaction details.
 * Deleted comments remain readable as tombstones when the target is accessible.
 */
@Injectable()
export class GetCommentUseCase implements IGetCommentUseCase {
  constructor(
    @Inject(COMMENT_REPOSITORY)
    private readonly commentRepository: ICommentRepository,

    @Inject(COMMENT_QUERY_REPOSITORY)
    private readonly commentQueryRepository: ICommentQueryRepository,

    @Inject(COMMENT_ACCESS_SERVICE)
    private readonly accessService: ICommentAccessService
  ) {}

  async execute(input: GetCommentInput): Promise<GetCommentOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const actorId = UserId.create(input.actorId)
    const commentId = CommentId.create(input.commentId)

    const comment = await this.commentRepository.findByWorkspaceIdAndId(
      workspaceId,
      commentId
    )

    if (!comment) {
      throw new CommentDomainException(
        'COMMENT_NOT_FOUND',
        'Comment was not found',
        HttpStatus.NOT_FOUND
      )
    }

    await this.accessService.assertCanComment(
      workspaceId,
      actorId,
      comment.target
    )

    const [result] = await this.commentQueryRepository.findReadModels(
      workspaceId,
      [comment],
      actorId
    )

    return { comment: result }
  }
}
