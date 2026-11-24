import { HttpStatus, Inject, Injectable } from '@nestjs/common'

import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'

import { CommentDomainException } from '../../../domain/exceptions/comment-domain.exception'
import { CommentContent } from '../../../domain/value-objects/comment-content.vo'
import { CommentId } from '../../../domain/value-objects/comment-id.vo'

import {
  COMMENT_REPOSITORY,
  type ICommentRepository,
} from '../../ports/comment-repository.port'
import {
  COMMENT_ACCESS_SERVICE,
  type ICommentAccessService,
} from '../../services/comment-access.service'
import { toCommentResponse } from '../../models/comment-response.model'

import type { UpdateCommentInput } from './update-comment.input'
import type { UpdateCommentOutput } from './update-comment.output'
import type { IUpdateCommentUseCase } from './update-comment.interface'

/**
 * Updates comment content with author authorization.
 * Uses revision checks to prevent concurrent edits from overwriting changes.
 */
@Injectable()
export class UpdateCommentUseCase implements IUpdateCommentUseCase {
  constructor(
    @Inject(COMMENT_REPOSITORY)
    private readonly commentRepository: ICommentRepository,

    @Inject(COMMENT_ACCESS_SERVICE)
    private readonly accessService: ICommentAccessService
  ) {}

  async execute(input: UpdateCommentInput): Promise<UpdateCommentOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const actorId = UserId.create(input.actorId)
    const commentId = CommentId.create(input.commentId)

    const comment = await this.commentRepository.findByWorkspaceIdAndId(
      workspaceId,
      commentId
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
        'COMMENT_EDIT_FORBIDDEN',
        'Only the comment author can edit this comment',
        HttpStatus.FORBIDDEN
      )
    }

    if (comment.revision !== input.revision) {
      throw new CommentDomainException(
        'COMMENT_CONFLICT',
        'Comment has changed; refresh before editing',
        HttpStatus.CONFLICT
      )
    }

    const content = CommentContent.create(input.content)

    await this.accessService.assertMentions(
      workspaceId,
      content.mentionedUserIds
    )

    comment.edit(content)

    await this.commentRepository.update(comment)

    return {
      comment: toCommentResponse(comment),
    }
  }
}
