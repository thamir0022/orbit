import { Inject, Injectable } from '@nestjs/common'
import { UserId } from '@/modules/user/domain'
import {
  ROLE_REPOSITORY,
  type IRoleRepository,
} from '@/modules/authorization/application/repositories/role.repository'
import { SystemRole } from '@/modules/authorization/domain/enums/system-role.enum'
import { RoleName } from '@/modules/authorization/domain/value-objects/role-name.vo'
import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '@/modules/subscription/application/subscription-entitlement.port'
import { DomainException } from '@/shared/domain'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '../../domain'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type IWorkspaceMemberRepository,
} from '../repository/workspace-member.repository.interface'
import {
  WORKSPACE_REPOSITORY,
  type IWorkspaceRepository,
} from '../repository/workspace.repository.interface'
import {
  WORKSPACE_OVERVIEW_REPOSITORY,
  type IWorkspaceOverviewRepository,
} from '../ports/workspace-overview.repository'

export const GET_WORKSPACE_OVERVIEW = Symbol('GetWorkspaceOverview')

/** Serves workspace members and includes capacity details for owners and workspace admins. */
@Injectable()
export class GetWorkspaceOverview {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: IWorkspaceMemberRepository,
    @Inject(ROLE_REPOSITORY) private readonly roles: IRoleRepository,
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly billing: ISubscriptionEntitlementService,
    @Inject(WORKSPACE_OVERVIEW_REPOSITORY)
    private readonly overview: IWorkspaceOverviewRepository
  ) {}

  /** Resolves trusted tenant and role information before any aggregate is read. */
  async execute(
    workspaceId: string | undefined,
    actorId: string,
    days: number
  ) {
    if (!workspaceId) throw this.accessDenied()
    const id = WorkspaceId.create(workspaceId)
    const [workspace, [member]] = await Promise.all([
      this.workspaces.findById(id),
      this.members.findMembersByWorkspaceIdAndUserIds({
        workspaceId: id,
        userIds: [UserId.create(actorId)],
      }),
    ])
    if (
      workspace?.status !== WorkspaceStatus.ACTIVE ||
      member?.status !== WorkspaceMemberStatus.ACTIVE
    )
      throw this.accessDenied()
    const isAdmin =
      workspace.ownerId.value === actorId ||
      member.roleId.value ===
        (
          await this.roles.findSystemRoleByName(
            RoleName.create(SystemRole.WORKSPACE_ADMIN).value
          )
        )?.id.value
    const [summary, { plan }, usage] = await Promise.all([
      this.overview.read(workspaceId, actorId, days, new Date()),
      this.billing.resolve(workspaceId),
      isAdmin ? this.billing.getUsage(workspaceId) : null,
    ])
    const { projects, members, teams, storageBytes } =
      plan.terms.entitlements.limits
    return {
      ...summary,
      workspaceId,
      planName: plan.terms.name,
      limits: isAdmin ? { projects, members, teams, storageBytes } : null,
      usage: usage && {
        projects: usage.projects,
        members: usage.members,
        teams: usage.teams,
        storageBytes: usage.storageBytes + usage.reservedStorageBytes,
      },
    }
  }

  private accessDenied() {
    return new DomainException({
      code: 'WORKSPACE_ACCESS_DENIED',
      statusCode: 403,
      message: 'An active workspace membership is required.',
    })
  }
}
