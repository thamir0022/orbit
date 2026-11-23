import { HttpStatus, Inject, Injectable } from '@nestjs/common'

import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'

import { CommentDomainException } from '../../../domain/exceptions/comment-domain.exception'
import { CommentId } from '../../../domain/value-objects/comment-id.vo'

import {
  COMMENT_REPOSITORY,
  type ICommentRepository,
} from '../../ports/comment-repository.port'
import {
  COMMENT_REACTION_REPOSITORY,
  type ICommentReactionRepository,
} from '../../ports/comment-reaction-repository.port'
import {
  COMMENT_ACCESS_SERVICE,
  type ICommentAccessService,
} from '../../services/comment-access.service'

import type { DeleteCommentInput } from './delete-comment.input'
import type { IDeleteCommentUseCase } from './delete-comment.interface'

/**
 * Soft-deletes author-owned comments while preserving reply relationships.
 * Removes associated reactions within the same database transaction.
 */
@Injectable()
export class DeleteCommentUseCase implements IDeleteCommentUseCase {
  constructor(
    @Inject(COMMENT_REPOSITORY)
    private readonly commentRepository: ICommentRepository,

    @Inject(COMMENT_REACTION_REPOSITORY)
    private readonly reactionRepository: ICommentReactionRepository,

    @Inject(COMMENT_ACCESS_SERVICE)
    private readonly accessService: ICommentAccessService,

    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager
  ) {}

  async execute(input: DeleteCommentInput): Promise<void> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const actorId = UserId.create(input.actorId)
    const commentId = CommentId.create(input.commentId)

    await this.transactionManager.executeTransaction(async (session) => {
      const comment = await this.commentRepository.findByWorkspaceIdAndId(
        workspaceId,
        commentId,
        { session }
      )

      if (!comment || comment.isDeleted) {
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

      if (comment.authorId.value !== actorId.value) {
        throw new CommentDomainException(
          'COMMENT_DELETE_FORBIDDEN',
          'Only the comment author can delete this comment',
          HttpStatus.FORBIDDEN
        )
      }

      comment.delete(actorId)

      await this.commentRepository.update(comment, { session })

      await this.reactionRepository.removeAllForComment(
        workspaceId,
        commentId,
        { session }
      )
    })
  }
}
