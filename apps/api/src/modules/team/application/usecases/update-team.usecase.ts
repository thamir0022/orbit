import {
  TEAM_ACCESS_SERVICE,
  ITeamAccessService,
} from '../services/team-access.service.interface'
import { Inject, Injectable } from '@nestjs/common'
import { UpdateTeamInput, UpdateTeamOutput } from '../dtos'
import { IUpdateTeamUseCase } from './update-team.interface'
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
import { TEAM_REPOSITORY, TeamRepository } from '../ports/team-repository.port'
import {
  WorkspaceNotActiveException,
  WorkspaceNotFoundException,
} from '@/modules/workspace/domain/exceptions/workspace.exception'
import {
  TeamAlreadyExistsException,
  TeamLeadNotActiveWorkspaceMemberException,
  TeamLeadNotWorkspaceMemberException,
  TeamNotFoundException,
} from '../../domain/exceptions'
import {
  TEAM_QUERY_REPOSITORY,
  TeamQueryRepository,
} from '../ports/team-query-repository.port'
import { UserId } from '@/modules/user/domain'
import { ITransactionManager, TRANSACTION_MANAGER } from '@/shared/application'
import { TeamKey } from '../../domain/value-objects/team-key.vo'

/** Updates team details and protects leadership and status changes. */

@Injectable()
export class UpdateTeamUseCase implements IUpdateTeamUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaceRepository: IWorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly workspaceMemberRepository: IWorkspaceMemberRepository,
    @Inject(TEAM_REPOSITORY)
    private readonly teamRepository: TeamRepository,
    @Inject(TEAM_QUERY_REPOSITORY)
    private readonly teamQueryRepository: TeamQueryRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager
  ) {}

  async execute(input: UpdateTeamInput): Promise<UpdateTeamOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)

    const key = TeamKey.create(input.key)

    const workspace = await this.workspaceRepository.findById(workspaceId)

    if (!workspace) throw new WorkspaceNotFoundException()

    if (workspace.status !== WorkspaceStatus.ACTIVE)
      throw new WorkspaceNotActiveException(workspace.status)

    await this.transactionManager.executeTransaction(
      async (session) => {
        const team = await this.teamRepository.findByWorkspaceIdAndKey(
          { workspaceId, key },
          { session }
        )

        if (!team) throw new TeamNotFoundException()

        // Protect team settings with current membership and leadership.
        if (
          (input.leadId !== undefined &&
            input.leadId !== (team.leadId?.value ?? null)) ||
          (input.status !== undefined && input.status !== team.status)
        )
          await this.access.assertLead(team, input.actorId, { session })
        else await this.access.assertMember(team, input.actorId, { session })

        if (input.name) {
          const teamWithSameName =
            await this.teamRepository.findByWorkspaceIdAndName(
              {
                workspaceId,
                name: input.name,
              },
              { session }
            )

          if (teamWithSameName && !team.id.equals(teamWithSameName.id))
            throw new TeamAlreadyExistsException(input.name)
        }

        if (input.leadId) {
          // A new lead must already be an active member of the owning team.
          await this.access.assertMember(team, input.leadId, { session })
          const leadId = UserId.create(input.leadId)

          const member = await this.workspaceMemberRepository.findMember({
            workspaceId,
            memberId: leadId,
          })

          if (!member) throw new TeamLeadNotWorkspaceMemberException()

          if (member.status !== WorkspaceMemberStatus.ACTIVE)
            throw new TeamLeadNotActiveWorkspaceMemberException()
        }

        team.updateTeam({
          name: input.name,
          description: input.description,
          avatarUrl: input.avatarUrl,
          leadId: input.leadId,
          status: input.status,
        })

        await this.teamRepository.save(team, { session })
      },
      { retryTransient: true }
    )

    const result = await this.teamQueryRepository.findByWorkspaceIdAndKey({
      workspaceId,
      key,
    })

    return {
      team: result!,
    }
  }
}
