import { randomUUID } from 'node:crypto'
import { TeamRepository } from '@/modules/team/application/ports/team-repository.port'
import { ITeamAccessService } from '@/modules/team/application/services/team-access.service.interface'
import { SprintQueryRepository } from '../../ports/sprint-query-repository.port'
import { GetSprintUseCase } from './get-sprint.use-case'

const scope = {
  workspaceId: randomUUID(),
  teamId: randomUUID(),
  actorId: randomUUID(),
}

it.each([{ number: 1 }, { sprintId: randomUUID() }])(
  'checks current team membership before returning sprint details',
  async (selector) => {
    const findOne = jest.fn().mockResolvedValue({ id: randomUUID(), number: 1 })
    const query = { findOne } as unknown as SprintQueryRepository
    const teams = {
      findByWorkspaceIdAndId: jest.fn().mockResolvedValue({ id: scope.teamId }),
    } as unknown as TeamRepository
    const accessDenied = new Error('Membership revoked')
    const access = {
      assertMemberOrLead: jest.fn().mockRejectedValue(accessDenied),
    } as unknown as ITeamAccessService
    const useCase = new GetSprintUseCase(query, teams, access)
    await expect(useCase.execute({ ...scope, ...selector })).rejects.toBe(
      accessDenied
    )
    expect(findOne).not.toHaveBeenCalled()
  }
)

it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
  'rejects an invalid numbered URL (%d)',
  async (number) => {
    const useCase = new GetSprintUseCase(
      {} as SprintQueryRepository,
      {} as TeamRepository,
      {} as ITeamAccessService
    )
    await expect(useCase.execute({ ...scope, number })).rejects.toMatchObject({
      httpStatusCode: 400,
    })
  }
)
