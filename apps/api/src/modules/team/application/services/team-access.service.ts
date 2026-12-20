import { Inject, Injectable } from '@nestjs/common'
import { DomainException } from '@/shared/domain'
import { UserId } from '@/modules/user/domain'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '@/modules/workspace/domain'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  IWorkspaceMemberRepository,
  WORKSPACE_REPOSITORY,
  IWorkspaceRepository,
} from '@/modules/workspace/application'
import { Team } from '../../domain/entities/team.entity'
import { TeamId } from '../../domain'
import { TEAM_REPOSITORY, TeamRepository } from '../ports/team-repository.port'
import {
  TEAM_MEMBER_REPOSITORY,
  TeamMemberRepository,
} from '../ports/team-member-repository.port'
import { ITransactionOptions } from '@/shared/application'
import { ITeamAccessService } from './team-access.service.interface'

/** Enforces team membership and leadership rules independently of role permissions. */

@Injectable()
export class TeamAccessService implements ITeamAccessService {
  constructor(
    @Inject(TEAM_MEMBER_REPOSITORY)
    private readonly members: TeamMemberRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly workspaceMembers: IWorkspaceMemberRepository,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(TEAM_REPOSITORY) private readonly teams: TeamRepository
  ) {}

  // Check both memberships so a removed workspace member cannot keep team access.
  async assertMember(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<void> {
    if (!(await this.isActiveMember(team, actorId, options))) this.deny()
  }

  async isActiveMember(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<boolean> {
    if (!actorId) return false
    const userId = UserId.create(actorId)
    const workspaceMember = await this.workspaceMembers.findMember({
      workspaceId: team.workspaceId,
      memberId: userId,
    })
    if (workspaceMember?.status !== WorkspaceMemberStatus.ACTIVE) return false
    const member = await this.members.findByWorkspaceIdAndTeamIdAndUserId(
      { workspaceId: team.workspaceId, teamId: team.id, userId },
      options
    )
    return member?.isActive() ?? false
  }

  async assertMemberOrLead(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<void> {
    if (await this.isActiveMember(team, actorId, options)) return
    await this.assertLead(team, actorId, options)
  }

  private async hasActiveLead(
    team: Team,
    options?: ITransactionOptions
  ): Promise<boolean> {
    return (
      !!team.leadId && this.isActiveMember(team, team.leadId.value, options)
    )
  }

  // Only the workspace owner can recover a team without an active lead.
  async assertLead(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<void> {
    if (!(await this.canLead(team, actorId, options))) this.deny()
  }

  /** Reuses the lifecycle permission for commands and planning controls. */
  async canLead(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<boolean> {
    if (!actorId) return false
    if (
      team.leadId &&
      (await this.isActiveMember(team, team.leadId.value, options))
    ) {
      return team.leadId.value === actorId
    }
    return this.isRecoveryOwner(team.workspaceId, actorId, options)
  }

  private async isRecoveryOwner(
    workspaceId: WorkspaceId,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<boolean> {
    const workspace = await this.workspaces.findById(workspaceId, options)
    if (
      workspace?.status !== WorkspaceStatus.ACTIVE ||
      workspace.ownerId.value !== actorId
    )
      return false

    const owner = await this.workspaceMembers.findMember({
      workspaceId,
      memberId: UserId.create(actorId),
    })
    return owner?.status === WorkspaceMemberStatus.ACTIVE
  }

  async recoveryTeamIds(
    workspaceId: WorkspaceId,
    actorId: string,
    teamId?: TeamId
  ): Promise<TeamId[]> {
    if (!(await this.isRecoveryOwner(workspaceId, actorId))) return []
    const teams = teamId
      ? [await this.teams.findByWorkspaceIdAndId(workspaceId, teamId)]
      : await this.teams.findByWorkspaceId(workspaceId)
    const recoverable = await Promise.all(
      teams.map(async (team) =>
        team && !(await this.hasActiveLead(team)) ? team.id : null
      )
    )
    return recoverable.filter((id) => id !== null)
  }
  private deny(): never {
    throw new DomainException({
      code: 'TEAM_ACCESS_DENIED',
      message: 'You do not have access to perform this team operation.',
      statusCode: 403,
    })
  }
}
