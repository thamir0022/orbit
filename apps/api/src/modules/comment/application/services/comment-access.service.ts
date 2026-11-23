import { HttpStatus, Inject, Injectable } from '@nestjs/common'

import { UserId } from '@/modules/user/domain'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '@/modules/workspace/domain'
import {
  IWorkspaceMemberRepository,
  IWorkspaceRepository,
  WORKSPACE_MEMBER_REPOSITORY,
  WORKSPACE_REPOSITORY,
} from '@/modules/workspace/application'

import { CommentDomainException } from '../../domain/exceptions/comment-domain.exception'
import { CommentTarget } from '../../domain/value-objects/comment-target.vo'
import {
  COMMENT_TARGET_READER,
  ICommentTargetReader,
} from '../ports/comment-target-reader.port'

export const COMMENT_ACCESS_SERVICE = Symbol('COMMENT_ACCESS_SERVICE')

/** Coordinates resource access and mention eligibility for comment mutations. */
export interface ICommentAccessService {
  assertCanComment(
    workspaceId: WorkspaceId,
    actorId: UserId,
    target: CommentTarget
  ): Promise<void>

  assertMentions(
    workspaceId: WorkspaceId,
    mentionedUserIds: readonly string[]
  ): Promise<void>
}

/**
 * Enforces workspace membership and target validation for comments.
 * Target-specific access policies can be extended through the reader port.
 */
@Injectable()
export class CommentAccessService implements ICommentAccessService {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaceRepository: IWorkspaceRepository,

    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly memberRepository: IWorkspaceMemberRepository,

    @Inject(COMMENT_TARGET_READER)
    private readonly targetReader: ICommentTargetReader
  ) {}

  async assertCanComment(
    workspaceId: WorkspaceId,
    actorId: UserId,
    target: CommentTarget
  ): Promise<void> {
    const workspace = await this.workspaceRepository.findById(workspaceId)

    if (!workspace || workspace.status !== WorkspaceStatus.ACTIVE) {
      throw new CommentDomainException(
        'COMMENT_WORKSPACE_UNAVAILABLE',
        'Workspace is not available for comments',
        HttpStatus.FORBIDDEN
      )
    }

    const member = await this.memberRepository.findMember({
      workspaceId,
      memberId: actorId,
    })

    if (member?.status !== WorkspaceMemberStatus.ACTIVE) {
      throw new CommentDomainException(
        'COMMENT_ACCESS_DENIED',
        'You do not have permission to comment in this workspace',
        HttpStatus.FORBIDDEN
      )
    }

    const targetExists = await this.targetReader.exists(workspaceId, target)

    if (!targetExists) {
      throw new CommentDomainException(
        'COMMENT_TARGET_NOT_FOUND',
        'Comment target was not found',
        HttpStatus.NOT_FOUND
      )
    }
  }

  /** Ensures every mentioned identity belongs to an active workspace member. */
  async assertMentions(
    workspaceId: WorkspaceId,
    mentionedUserIds: readonly string[]
  ): Promise<void> {
    if (mentionedUserIds.length === 0) {
      return
    }

    const uniqueUserIds = [...new Set(mentionedUserIds)]

    const members =
      await this.memberRepository.findMembersByWorkspaceIdAndUserIds({
        workspaceId,
        userIds: uniqueUserIds.map((id) => UserId.create(id)),
      })

    const activeUserIds = new Set(
      members
        .filter((member) => member.status === WorkspaceMemberStatus.ACTIVE)
        .map((member) => member.userId.value)
    )

    if (uniqueUserIds.some((id) => !activeUserIds.has(id))) {
      throw new CommentDomainException(
        'COMMENT_MENTION_INVALID',
        'Mentions must reference active workspace members',
        HttpStatus.BAD_REQUEST
      )
    }
  }
}
