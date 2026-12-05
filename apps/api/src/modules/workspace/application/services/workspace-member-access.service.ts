import { Inject, Injectable } from '@nestjs/common'
import type { ITransactionOptions } from '@/shared/application'
import { UserId } from '@/modules/user/domain'
import {
  ROLE_PERMISSION_REPOSITORY,
  type RolePermissionRepository,
} from '@/modules/authorization/application/repositories/role-permission.repository'
import { DomainException } from '@/shared/domain'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '../../domain'
import {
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

type MemberPermission = 'member:invite' | 'member:delete' | 'role:update'

@Injectable()
export class WorkspaceMemberAccessService {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: IWorkspaceMemberRepository,
    @Inject(ROLE_PERMISSION_REPOSITORY)
    private readonly rolePermissions: RolePermissionRepository
  ) {}

  async authorize(
    workspaceId: WorkspaceId,
    actorId: string,
    required: MemberPermission[],
    options: Required<ITransactionOptions>
  ) {
    const workspace = await this.workspaces.findById(workspaceId, options)
    if (!workspace) throw new WorkspaceNotFoundException()
    if (workspace.status !== WorkspaceStatus.ACTIVE)
      throw new WorkspaceNotActiveException(workspace.status)
    const [actor] = await this.members.findMembersByWorkspaceIdAndUserIds(
      { workspaceId, userIds: [UserId.fromString(actorId)] },
      options
    )
    if (actor?.status === WorkspaceMemberStatus.ACTIVE) {
      if (workspace.ownerId.value === actorId) return workspace
      const grants = await this.rolePermissions.findPermissionKeysByRoleId(
        actor.roleId.value,
        options
      )
      if (required.every((key) => grants.includes(key))) return workspace
    }

    throw new DomainException({
      code: 'WORKSPACE_MEMBER_ACCESS_DENIED',
      message:
        'You do not have permission to manage this workspace membership.',
      statusCode: 403,
    })
  }
}
