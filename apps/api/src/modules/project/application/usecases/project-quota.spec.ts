import type { ClientSession } from 'mongoose'
import { UuidUtil } from '@/shared/utils'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId, WorkspaceMemberStatus } from '@/modules/workspace/domain'
import { Project } from '../../domain/entities/project.entity'
import { ProjectKey } from '../../domain/value-objects/project-key.vo'
import { ProjectStatus } from '../../domain/enums/project-status.enum'
import { CreateProjectUseCase } from './create-project/create-project.usecase'
import { DeleteProjectUseCase } from './delete-project/delete-project.usecase'

import { UpdateProjectUseCase } from './update-project/update-project.usecase'

describe('project quota', () => {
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
    const create = new CreateProjectUseCase(
      repo as never,
      query as never,
      members as never,
      transactions,
      entitlements as never
    )
    const remove = new DeleteProjectUseCase(
      repo as never,
      members as never,
      transactions,
      entitlements as never
    )
    const update = new UpdateProjectUseCase(
      repo as never,
      query as never,
      members as never,
      transactions
    )
    return { entitlements, repo, members, create, update, remove }
  }

  it('consumes one slot in the session that saves the project', async () => {
    const { create, repo, entitlements } = setup()
    await create.execute(input)
    expect(entitlements.consume).toHaveBeenCalledWith(
      workspaceId.value,
      'projects',
      1,
      options
    )
    expect(repo.save).toHaveBeenCalledWith(expect.any(Project), options)
  })

  it('does not save a project when the quota is exhausted', async () => {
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

  it('cannot resurrect a concurrently deleted project through a status update', async () => {
    const { update, repo } = setup()
    const original = Project.create({
      workspaceId: workspaceId,
      name: input.name,
      key: ProjectKey.generate(input.name),
      createdBy: actor,
    })
    repo.findByWorkspaceIdAndKey.mockImplementation(
      (_key: unknown, scope?: typeof options) =>
        scope?.session === options.session ? null : original
    )
    await expect(
      update.execute({
        ...input,
        key: original.key.value,
        status: ProjectStatus.ARCHIVED,
      })
    ).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' })
    expect(repo.save).not.toHaveBeenCalled()
  })

  it('releases an archived project once when deleted', async () => {
    const { remove, repo, entitlements } = setup()
    const project = Project.create({
      workspaceId: workspaceId,
      name: input.name,
      key: ProjectKey.generate(input.name),
      createdBy: actor,
    })
    project.update({ status: ProjectStatus.ARCHIVED })
    repo.findByWorkspaceIdAndKey
      .mockResolvedValueOnce(project)
      .mockResolvedValue(null)
    const deletion = {
      workspaceId: workspaceId.value,
      projectKey: project.key.value,
      actorId: actor.value,
    }
    await remove.execute(deletion)
    expect(repo.findByWorkspaceIdAndKey).toHaveBeenCalledWith(
      { workspaceId, key: project.key },
      options
    )
    expect(repo.save).toHaveBeenCalledWith(project, options)
    expect(entitlements.release).toHaveBeenCalledWith(
      workspaceId.value,
      'projects',
      1,
      options
    )
    await expect(remove.execute(deletion)).rejects.toMatchObject({
      code: 'PROJECT_NOT_FOUND',
    })
    expect(entitlements.release).toHaveBeenCalledTimes(1)
  })
})
