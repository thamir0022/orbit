import { SprintValidationException } from '../../../domain/exceptions/sprint-validation.exception'
import { Inject, Injectable } from '@nestjs/common'

import { WorkspaceId, WorkspaceStatus } from '@/modules/workspace/domain'
import {
  WORKSPACE_REPOSITORY,
  IWorkspaceRepository,
} from '@/modules/workspace/application'
import {
  TEAM_REPOSITORY,
  TeamRepository,
} from '@/modules/team/application/ports/team-repository.port'
import { UserId } from '@/modules/user/domain'

import {
  SPRINT_QUERY_REPOSITORY,
  SprintQueryRepository,
} from '../../ports/sprint-query-repository.port'

import { TeamId } from '@/modules/team/domain'
import {
  TEAM_ACCESS_SERVICE,
  ITeamAccessService,
} from '@/modules/team/application/services/team-access.service.interface'

import { GetSprintsInput } from './get-sprints.input'
import { GetSprintsOutput } from './get-sprints.output'
import { IGetSprintsUseCase } from './get-sprints.interface'

/**
 * Retrieves sprints using the optimized query-side repository.
 *
 * The use case is responsible for translating application input
 * into query parameters. Read optimization remains inside the
 * query repository.
 */
@Injectable()
export class GetSprintsUseCase implements IGetSprintsUseCase {
  constructor(
    @Inject(SPRINT_QUERY_REPOSITORY)
    private readonly sprintQueryRepository: SprintQueryRepository,
    @Inject(TEAM_REPOSITORY) private readonly teams: TeamRepository,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService
  ) {}

  async execute(input: GetSprintsInput): Promise<GetSprintsOutput> {
    const workspaceId = WorkspaceId.create(input.workspaceId)

    const teamId = input.teamId ? TeamId.create(input.teamId) : undefined

    // Reject invalid ranges before building a database query.
    for (const [from, to] of [
      [input.startDateFrom, input.startDateTo],
      [input.endDateFrom, input.endDateTo],
    ]) {
      const lower = this.toDate(from)
      const upper = this.toDate(to)
      if (lower && upper && lower > upper)
        throw new SprintValidationException(
          'Filter start must not be after filter end.'
        )
    }
    const result = await this.sprintQueryRepository.findMany({
      recoveryTeamIds: await this.access.recoveryTeamIds(
        workspaceId,
        input.actorId,
        teamId
      ),
      actorId: UserId.create(input.actorId),
      workspaceId,

      filters: {
        teamId,

        status: input.status,
        statuses: input.statuses,

        search: input.search?.trim() || undefined,

        startDateFrom: this.toDate(input.startDateFrom),
        startDateTo: this.toDate(input.startDateTo),

        endDateFrom: this.toDate(input.endDateFrom),
        endDateTo: this.toDate(input.endDateTo),
      },

      pagination: {
        page: input.page ?? 1,
        limit: input.limit ?? 20,
      },

      sort: {
        field: input.sortField ?? 'startDate',
        order: input.sortOrder ?? 'desc',
      },
    })

    return {
      ...(await this.planningAccess(workspaceId, teamId, input.actorId)),
      sprints: result.items,
      total: result.total,
      page: result.page,
      limit: result.limit,
      hasNextPage: result.hasNextPage,
    }
  }

  /** Reports available actions using the same membership rules as sprint commands. */
  private async planningAccess(
    workspaceId: WorkspaceId,
    teamId: TeamId | undefined,
    actorId: string
  ) {
    if (teamId) {
      const [workspace, team] = await Promise.all([
        this.workspaces.findById(workspaceId),
        this.teams.findByWorkspaceIdAndId(workspaceId, teamId),
      ])
      if (workspace?.status === WorkspaceStatus.ACTIVE && team?.isActive) {
        const [canManage, canEditScope] = await Promise.all([
          this.access.canLead(team, actorId),
          this.access.isActiveMember(team, actorId),
        ])
        return { canManage, canEditScope }
      }
    }
    return { canManage: false, canEditScope: false }
  }

  /**
   * Converts an application date value into a Date instance.
   */
  private toDate(value?: Date | string): Date | undefined {
    if (!value) {
      return undefined
    }

    const date = new Date(value)
    if (Number.isNaN(date.getTime()))
      throw new SprintValidationException('Filter date must be valid.')
    return date
  }
}
