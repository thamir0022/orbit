import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '@/modules/subscription/application/subscription-entitlement.port'
import { HttpStatus, Inject, Injectable } from '@nestjs/common'

import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'

import { Comment } from '../../../domain/entities/comment.entity'
import { CommentDomainException } from '../../../domain/exceptions/comment-domain.exception'
import { CommentId } from '../../../domain/value-objects/comment-id.vo'
import { CommentTarget } from '../../../domain/value-objects/comment-target.vo'

import {
  COMMENT_REPOSITORY,
  type ICommentRepository,
} from '../../ports/comment-repository.port'
import {
  COMMENT_ACCESS_SERVICE,
  type ICommentAccessService,
} from '../../services/comment-access.service'
import { toCommentResponse } from '../../models/comment-response.model'

import type { CreateCommentInput } from './create-comment.input'
import type { CreateCommentOutput } from './create-comment.output'
import type { ICreateCommentUseCase } from './create-comment.interface'

/**
 * Creates workspace-scoped comments and replies.
 * Validates resource access, root-thread relationships, and mentions.
 */
@Injectable()
export class CreateCommentUseCase implements ICreateCommentUseCase {
  constructor(
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly entitlements: ISubscriptionEntitlementService,
    @Inject(COMMENT_REPOSITORY)
    private readonly commentRepository: ICommentRepository,

    @Inject(COMMENT_ACCESS_SERVICE)
    private readonly accessService: ICommentAccessService
  ) {}

  async execute(input: CreateCommentInput): Promise<CreateCommentOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const actorId = UserId.create(input.actorId)
    const target = CommentTarget.create(input.targetType, input.targetId)

    await this.accessService.assertCanComment(workspaceId, actorId, target)

    await this.entitlements.requireFeature(workspaceId.value, 'comments')

    let comment: Comment

    if (input.parentId) {
      const root = await this.commentRepository.findByWorkspaceIdAndId(
        workspaceId,
        CommentId.create(input.parentId)
      )

      if (
        !root ||
        !root.isRoot ||
        root.isDeleted ||
        root.target.type !== target.type ||
        root.target.id !== target.id
      ) {
        throw new CommentDomainException(
          'COMMENT_THREAD_INVALID',
          'The parent comment is not an active root of this resource',
          HttpStatus.BAD_REQUEST
        )
      }

      comment = Comment.createReply(root, {
        authorId: actorId.value,
        content: input.content,
      })
    } else {
      comment = Comment.create({
        workspaceId: workspaceId.value,
        target,
        authorId: actorId.value,
        content: input.content,
      })
    }

    await this.accessService.assertMentions(
      workspaceId,
      comment.mentionedUserIds
    )

    await this.commentRepository.create(comment)

    return {
      comment: toCommentResponse(comment),
    }
  }
}
