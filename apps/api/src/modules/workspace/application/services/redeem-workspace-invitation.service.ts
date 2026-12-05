import { Inject, Injectable } from '@nestjs/common'
import type { ITransactionOptions } from '@/shared/application'
import type { User } from '@/modules/user/domain'
import {
  ROLE_REPOSITORY,
  type IRoleRepository,
} from '@/modules/authorization/application/repositories/role.repository'
import { assertAssignableMemberRole } from './workspace-member-role'
import { WorkspaceMember, WorkspaceStatus } from '../../domain'
import {
  UserAlreadyWorkspaceMemberException,
  WorkspaceInvitationNotFoundException,
  WorkspaceNotActiveException,
  WorkspaceNotFoundException,
} from '../../domain/exceptions/workspace.exception'
import {
  WORKSPACE_REPOSITORY,
  type IWorkspaceRepository,
} from '../repository/workspace.repository.interface'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type IWorkspaceMemberRepository,
} from '../repository/workspace-member.repository.interface'
import {
  WORKSPACE_INVITATION_REPOSITORY,
  type IWorkspaceInvitationRepository,
} from '../repository/workspace-invitation.repository.interface'
import { WorkspaceMemberCapacityService } from './workspace-member-capacity.service'

/** Both sign-up and signed-in acceptance exchange a reserved seat for one active member. */
@Injectable()
export class RedeemWorkspaceInvitationService {
  constructor(
    @Inject(WORKSPACE_INVITATION_REPOSITORY)
    private readonly invitations: IWorkspaceInvitationRepository,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: IWorkspaceMemberRepository,
    @Inject(ROLE_REPOSITORY) private readonly roles: IRoleRepository,
    private readonly capacity: WorkspaceMemberCapacityService
  ) {}

  async redeem(
    tokenHash: string,
    user: User,
    options: Required<ITransactionOptions>
  ) {
    const invitation = await this.invitations.findByTokenHash(
      tokenHash,
      options
    )
    if (!invitation) throw new WorkspaceInvitationNotFoundException()
    invitation.accept(user.email)
    const workspace = await this.workspaces.findById(
      invitation.workspaceId,
      options
    )
    if (!workspace) throw new WorkspaceNotFoundException()
    if (workspace.status !== WorkspaceStatus.ACTIVE)
      throw new WorkspaceNotActiveException(workspace.status)
    const role = await this.roles.findById(invitation.roleId.value, options)
    assertAssignableMemberRole(role, workspace.id)
    if (
      await this.members.exists(
        { workspaceId: workspace.id, userId: user.userId },
        options
      )
    ) {
      throw new UserAlreadyWorkspaceMemberException()
    }

    await this.invitations.save(invitation, options)
    await this.members.save(
      WorkspaceMember.create({
        workspaceId: workspace.id,
        userId: user.userId,
        roleId: role.id,
        invitedAt: invitation.createdAt,
        invitedBy: invitation.invitedBy.value,
      }),
      options
    )
    // A legacy owner invitation adds a membership row, but the owner already occupies a seat.
    if (workspace.ownerId.equals(user.userId))
      await this.capacity.release(workspace.id, options)
    return { workspace, invitation }
  }
}
