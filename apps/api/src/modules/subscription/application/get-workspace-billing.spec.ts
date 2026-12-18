import { UuidUtil } from '@/shared/utils'
import { GetWorkspaceBilling } from './get-workspace-billing'
import { createSeedPlans } from './plan-seeder'

describe('workspace billing overview', () => {
  const workspaceId = UuidUtil.generate()
  const actorId = UuidUtil.generate()
  const member = { findMember: jest.fn() }
  const entitlements = { resolve: jest.fn() }
  const catalog = { list: jest.fn() }
  const billing = new GetWorkspaceBilling(member, entitlements, catalog)

  beforeEach(() => jest.resetAllMocks())

  it('keeps an unpublished current plan visible and offers only available upgrades', async () => {
    const [free, starter, pro] = createSeedPlans()
    const current = starter.edit({ available: false })
    member.findMember.mockResolvedValue({ status: 'active' })
    entitlements.resolve.mockResolvedValue({ plan: current })
    catalog.list.mockResolvedValue([free, current, pro])
    const result = await billing.execute(workspaceId, actorId)
    expect(entitlements.resolve).toHaveBeenCalledWith(workspaceId)
    expect(result.currentPlan.name).toBe('Starter')
    expect(
      result.availablePlans.map(({ name, isUpgrade }) => [name, isUpgrade])
    ).toEqual([
      ['Free', false],
      ['Pro', true],
    ])
  })

  it('denies a suspended member before reading subscription data', async () => {
    member.findMember.mockResolvedValue({ status: 'suspended' })
    await expect(billing.execute(workspaceId, actorId)).rejects.toMatchObject({
      httpStatusCode: 403,
    })
    expect(entitlements.resolve).not.toHaveBeenCalled()
    expect(catalog.list).not.toHaveBeenCalled()
  })
})
