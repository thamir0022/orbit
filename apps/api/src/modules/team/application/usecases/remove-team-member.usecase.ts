import {
  APPLICATION_EVENT_PUBLISHER,
  type ApplicationEventPublisher,
} from '@/shared/application/events/application-event-publisher.port'
import { publishAccessWithdrawal } from '@/shared/application/events/access-withdrawn'
import {
  TEAM_ACCESS_SERVICE,
  ITeamAccessService,
} from '../services/team-access.service.interface'
import { DomainException } from '@/shared/domain'
import { Inject, Injectable } from '@nestjs/common'
import { RemoveTeamMemberInput } from '../dtos'
import { IRemoveTeamMemberUseCase } from './remove-team-member.interface'
import {
  IWorkspaceRepository,
  WORKSPACE_REPOSITORY,
} from '@/modules/workspace/application'
import {
  TEAM_MEMBER_REPOSITORY,
  TeamMemberRepository,
} from '../ports/team-member-repository.port'
import { WorkspaceId, WorkspaceStatus } from '@/modules/workspace/domain'
import { TEAM_REPOSITORY, TeamRepository } from '../ports/team-repository.port'
import {
  WorkspaceNotActiveException,
  WorkspaceNotFoundException,
} from '@/modules/workspace/domain/exceptions/workspace.exception'
import { UserId } from '@/modules/user/domain'
import {
  TeamInactiveException,
  TeamMemberNotFoundException,
  TeamNotFoundException,
} from '../../domain/exceptions'
import { TeamKey } from '../../domain/value-objects/team-key.vo'

/** Removes memberships while preserving the current team lead. */

@Injectable()
export class RemoveTeamMemberUseCase implements IRemoveTeamMemberUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaceRepository: IWorkspaceRepository,
    @Inject(TEAM_REPOSITORY)
    private readonly teamRepository: TeamRepository,
    @Inject(TEAM_MEMBER_REPOSITORY)
    private readonly teamMemberRepository: TeamMemberRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService,
    @Inject(APPLICATION_EVENT_PUBLISHER)
    private readonly events: ApplicationEventPublisher
  ) {}

  async execute(input: RemoveTeamMemberInput): Promise<void> {
    const workspaceId = WorkspaceId.create(input.workspaceId)

    const workspace = await this.workspaceRepository.findById(workspaceId)

    if (!workspace) throw new WorkspaceNotFoundException()

    if (workspace.status !== WorkspaceStatus.ACTIVE)
      throw new WorkspaceNotActiveException(workspace.status)

    const key = TeamKey.create(input.teamKey)
    const memberId = UserId.create(input.memberId)

    const team = await this.teamRepository.findByWorkspaceIdAndKey({
      workspaceId,
      key,
    })

    if (!team) throw new TeamNotFoundException()

    if (!team.isActive) throw new TeamInactiveException()

    // Only the lead can change membership and grant access to sprint scope.
    await this.access.assertLead(team, input.actorId)

    if (team.leadId?.value === input.memberId)
      throw new DomainException({
        code: 'TEAM_LEAD_REMOVAL_DENIED',
        message: 'Assign another team lead before removing the current lead.',
        statusCode: 409,
      })

    const teamMember =
      await this.teamMemberRepository.findByWorkspaceIdAndTeamIdAndUserId({
        workspaceId,
        teamId: team.id,
        userId: memberId,
      })

    if (!teamMember) throw new TeamMemberNotFoundException()

    const actorId = UserId.create(input.actorId)

    teamMember.remove(actorId)

    await this.teamMemberRepository.save(teamMember)
    await publishAccessWithdrawal(this.events, {
      workspaceId: workspaceId.value,
      teamId: team.id.value,
      userId: memberId.value,
    })
  }
}
