import { Inject, Injectable } from '@nestjs/common'

import { WorkspaceId } from '@/modules/workspace/domain'
import { TeamId } from '@/modules/team/domain'
import { TeamNotFoundException } from '@/modules/team/domain/exceptions'
import {
  TEAM_REPOSITORY,
  TeamRepository,
} from '@/modules/team/application/ports/team-repository.port'
import {
  TEAM_ACCESS_SERVICE,
  ITeamAccessService,
} from '@/modules/team/application/services/team-access.service.interface'

import {
  SPRINT_QUERY_REPOSITORY,
  SprintQueryRepository,
} from '../../ports/sprint-query-repository.port'
import { SprintId } from '../../../domain/value-objects/sprint-id.vo'
import { SprintNotFoundException } from '../../../domain/exceptions'
import { SprintValidationException } from '../../../domain/exceptions/sprint-validation.exception'

import { GetSprintInput } from './get-sprint.input'
import { GetSprintOutput } from './get-sprint.output'
import { IGetSprintUseCase } from './get-sprint.interface'

/**
 * Retrieves a single sprint using the optimized query repository.
 */
@Injectable()
export class GetSprintUseCase implements IGetSprintUseCase {
  constructor(
    @Inject(SPRINT_QUERY_REPOSITORY)
    private readonly sprintQueryRepository: SprintQueryRepository,
    @Inject(TEAM_REPOSITORY) private readonly teams: TeamRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService
  ) {}

  async execute(input: GetSprintInput): Promise<GetSprintOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const teamId = TeamId.create(input.teamId)
    if (
      'number' in input &&
      (!Number.isSafeInteger(input.number) || input.number < 1)
    )
      throw new SprintValidationException(
        'Sprint number must be a positive integer.'
      )
    const team = await this.teams.findByWorkspaceIdAndId(workspaceId, teamId)
    if (!team) throw new TeamNotFoundException()
    await this.access.assertMemberOrLead(team, input.actorId)

    const sprint = await this.sprintQueryRepository.findOne({
      workspaceId,
      teamId,
      ...('number' in input
        ? { number: input.number }
        : { sprintId: SprintId.create(input.sprintId) }),
    })

    if (!sprint) {
      throw new SprintNotFoundException()
    }

    return {
      sprint,
    }
  }
}
