import { Test } from '@nestjs/testing'
import { ROLE_REPOSITORY } from '@/modules/authorization/application/repositories/role.repository'
import { SUBSCRIPTION_ENTITLEMENTS } from '@/modules/subscription/application/subscription-entitlement.port'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { WORKSPACE_MEMBER_REPOSITORY } from '../repository/workspace-member.repository.interface'
import { WORKSPACE_REPOSITORY } from '../repository/workspace.repository.interface'
import { WORKSPACE_OVERVIEW_REPOSITORY } from '../ports/workspace-overview.repository'
import { GetWorkspaceOverview } from './get-workspace-overview.usecase'

/** Checks workspace membership and capacity visibility before returning dashboard data. */
describe('workspace overview access', () => {
  const id = UuidUtil.generate()
  const actor = UuidUtil.generate()
  const owner = UuidUtil.generate()
  const findMembers = jest.fn()
  const read = jest.fn()
  const getUsage = jest.fn()
  let overview: GetWorkspaceOverview

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        GetWorkspaceOverview,
        {
          provide: WORKSPACE_REPOSITORY,
          useValue: {
            findById: () => ({ status: 'active', ownerId: { value: owner } }),
          },
        },
        {
          provide: WORKSPACE_MEMBER_REPOSITORY,
          useValue: { findMembersByWorkspaceIdAndUserIds: findMembers },
        },
        {
          provide: ROLE_REPOSITORY,
          useValue: {
            findSystemRoleByName: () => ({ id: { value: 'admin' } }),
          },
        },
        {
          provide: SUBSCRIPTION_ENTITLEMENTS,
          useValue: {
            getUsage,
            resolve: () => ({
              plan: {
                terms: {
                  name: 'Free',
                  entitlements: { limits: { members: 10 } },
                },
              },
            }),
          },
        },
        { provide: WORKSPACE_OVERVIEW_REPOSITORY, useValue: { read } },
      ],
    }).compile()
    overview = module.get(GetWorkspaceOverview)
  })
  beforeEach(() => jest.clearAllMocks())

  it('rejects an inactive member before reading any aggregates', async () => {
    findMembers.mockResolvedValue([{ status: 'suspended' }])
    await expect(overview.execute(id, actor, 30)).rejects.toMatchObject({
      httpStatusCode: 403,
    })
    expect(read).not.toHaveBeenCalled()
  })
  it('returns the plan to ordinary members and omits administrative capacity', async () => {
    findMembers.mockResolvedValue([
      { status: 'active', roleId: { value: 'member' } },
    ])
    expect(await overview.execute(id, actor, 7)).toMatchObject({
      workspaceId: id,
      planName: 'Free',
      limits: null,
      usage: null,
    })
    expect(getUsage).not.toHaveBeenCalled()
    expect(read).toHaveBeenCalledWith(id, actor, 7, expect.any(Date))
  })
  it('includes reserved capacity in the total used by workspace admins', async () => {
    findMembers.mockResolvedValue([
      { status: 'active', roleId: { value: 'admin' } },
    ])
    getUsage.mockResolvedValue({
      members: 2,
      teams: 1,
      projects: 1,
      storageBytes: 100,
      reservedStorageBytes: 10,
    })
    expect(await overview.execute(id, actor, 90)).toMatchObject({
      limits: { members: 10 },
      usage: { members: 2, storageBytes: 110 },
    })
  })
})
