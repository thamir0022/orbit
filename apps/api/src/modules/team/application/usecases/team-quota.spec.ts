import type { ClientSession } from 'mongoose'
import { UuidUtil } from '@/shared/utils'
import { UserId } from '@/modules/user/domain'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '@/modules/workspace/domain'
import { Team } from '../../domain/entities/team.entity'
import { TeamKey } from '../../domain/value-objects/team-key.vo'
import { TeamStatus } from '../../domain/enums/team-status.enum'
import { CreateTeamUseCase } from './create-team.usecase'
import { DeleteTeamUseCase } from './delete-team.usecase'

import { UpdateTeamUseCase } from './update-team.usecase'

describe('team quota', () => {
  const workspaceId = WorkspaceId.create()
  const actor = UserId.create(UuidUtil.generate())
  const input = {
    workspaceId: workspaceId.value,
    actorId: actor.value,
    name: 'Orbit',
  }
  const options = { session: {} as ClientSession }
  const transactions = {
    executeTransaction: <T>(run: (session: ClientSession) => Promise<T>) =>
      run(options.session),
  }

  function setup() {
    const entitlements = { consume: jest.fn(), release: jest.fn() }
    const repo = {
      findByWorkspaceIdAndKey: jest.fn(),
      findByWorkspaceIdAndName: jest.fn(),
      save: jest.fn(),
    }
    const query = {
      findByWorkspaceIdAndKey: jest.fn().mockResolvedValue({ name: 'Orbit' }),
    }
    const members = {
      findMembersByWorkspaceIdAndUserIds: jest
        .fn()
        .mockResolvedValue([
          { userId: actor, status: WorkspaceMemberStatus.ACTIVE },
        ]),
    }
    const workspace = {
      findById: jest.fn().mockResolvedValue({ status: WorkspaceStatus.ACTIVE }),
    }
    const access = { assertLead: jest.fn() }
    const create = new CreateTeamUseCase(
      workspace as never,
      members as never,
      repo as never,
      {} as never,
      query as never,
      transactions,
      entitlements as never
    )
    const remove = new DeleteTeamUseCase(
      workspace as never,
      repo as never,
      access as never,
      transactions,
      entitlements as never
    )
    const update = new UpdateTeamUseCase(
      workspace as never,
      members as never,
      repo as never,
      query as never,
      access as never,
      transactions
    )
    return { entitlements, repo, members, create, update, remove, access }
  }

  it('consumes one slot in the session that saves the team', async () => {
    const { create, repo, entitlements } = setup()
    await create.execute(input)
    expect(entitlements.consume).toHaveBeenCalledWith(
      workspaceId.value,
      'teams',
      1,
      options
    )
    expect(repo.save).toHaveBeenCalledWith(expect.any(Team), options)
  })

  it('does not save a team when the quota is exhausted', async () => {
    const { create, repo, entitlements } = setup()
    const error = new Error('quota exceeded')
    entitlements.consume.mockRejectedValue(error)
    await expect(create.execute(input)).rejects.toBe(error)
    expect(repo.save).not.toHaveBeenCalled()
  })

  it('rejects a nonmember before checking quota', async () => {
    const { create, members, entitlements } = setup()
    members.findMembersByWorkspaceIdAndUserIds.mockResolvedValue([])
    await expect(create.execute(input)).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    })
    expect(entitlements.consume).not.toHaveBeenCalled()
  })

  it('cannot resurrect a concurrently deleted team through a status update', async () => {
    const { update, repo } = setup()
    const original = Team.create({
      workspaceId: workspaceId.value,
      name: input.name,
      key: TeamKey.generate(input.name),
      createdBy: actor.value,
    })
    repo.findByWorkspaceIdAndKey.mockImplementation(
      (_key: unknown, scope?: typeof options) =>
        scope?.session === options.session ? null : original
    )
    await expect(
      update.execute({
        ...input,
        key: original.key.value,
        status: TeamStatus.ARCHIVED,
      })
    ).rejects.toMatchObject({ code: 'TEAM_NOT_FOUND' })
    expect(repo.save).not.toHaveBeenCalled()
  })

  it('releases an archived team once when deleted', async () => {
    const { remove, repo, entitlements } = setup()
    const team = Team.create({
      workspaceId: workspaceId.value,
      name: input.name,
      key: TeamKey.generate(input.name),
      createdBy: actor.value,
    })
    team.updateTeam({ status: TeamStatus.ARCHIVED })
    repo.findByWorkspaceIdAndKey
      .mockResolvedValueOnce(team)
      .mockResolvedValue(null)
    const deletion = {
      workspaceId: workspaceId.value,
      key: team.key.value,
      userId: actor.value,
    }
    await remove.execute(deletion)
    expect(repo.findByWorkspaceIdAndKey).toHaveBeenCalledWith(
      { workspaceId, key: team.key },
      options
    )
    expect(repo.save).toHaveBeenCalledWith(team, options)
    expect(entitlements.release).toHaveBeenCalledWith(
      workspaceId.value,
      'teams',
      1,
      options
    )
    await expect(remove.execute(deletion)).rejects.toMatchObject({
      code: 'TEAM_NOT_FOUND',
    })
    expect(entitlements.release).toHaveBeenCalledTimes(1)
  })
})
