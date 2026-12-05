import { UuidUtil } from '@/shared/utils'
import type { ClientSession } from 'mongoose'
import { ProvisionWorkspaceSubscription } from './provision-workspace-subscription'

describe('workspace subscription provisioning', () => {
  const workspaceId = UuidUtil.generate()
  const planId = UuidUtil.generate()
  const options = { session: {} as ClientSession }

  function setup() {
    const plans = {
      list: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
      findByCode: jest.fn(),
      findById: jest.fn(),
      insertIfMissing: jest.fn(),
    }
    const subscriptions = { findByWorkspaceId: jest.fn(), insert: jest.fn() }
    const usage = { findByWorkspaceId: jest.fn(), insert: jest.fn() }
    const service = new ProvisionWorkspaceSubscription(
      plans,
      subscriptions,
      usage
    )
    return { service, plans, subscriptions, usage }
  }

  it('uses the stored Free plan and includes the owner in initial usage', async () => {
    const { service, plans, subscriptions, usage } = setup()
    plans.findByCode.mockResolvedValue({
      id: planId,
      available: true,
      monthlyPrice: 0,
      terms: { pricing: { annual: 0 } },
    })
    const refs = await service.provision(workspaceId, options)
    expect(plans.findByCode).toHaveBeenCalledWith('free', options)
    expect(subscriptions.insert).toHaveBeenCalledWith(
      expect.objectContaining({ id: refs.subscriptionId, workspaceId, planId }),
      options
    )
    expect(usage.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId,
        counts: {
          projects: 0,
          teams: 0,
          members: 1,
          storageBytes: 0,
          reservedStorageBytes: 0,
        },
      }),
      options
    )
    expect(refs.planId).toBe(planId)
  })

  it('preserves an existing subscription and its usage on rerun', async () => {
    const { service, plans, subscriptions, usage } = setup()
    const existing = { id: UuidUtil.generate(), planId: UuidUtil.generate() }
    subscriptions.findByWorkspaceId.mockResolvedValue(existing)
    usage.findByWorkspaceId.mockResolvedValue({ workspaceId })
    const readUsage = jest.fn()
    await expect(
      service.provision(workspaceId, options, readUsage)
    ).resolves.toEqual({
      planId: existing.planId,
      subscriptionId: existing.id,
    })
    expect(plans.findByCode).not.toHaveBeenCalled()
    expect(subscriptions.insert).not.toHaveBeenCalled()
    expect(readUsage).not.toHaveBeenCalled()
    expect(usage.insert).not.toHaveBeenCalled()
  })

  it('fails before writing when the default plan is unavailable', async () => {
    const { service, plans, subscriptions, usage } = setup()
    plans.findByCode.mockResolvedValue({ id: planId, available: false })
    await expect(service.provision(workspaceId, options)).rejects.toMatchObject(
      {
        code: 'DEFAULT_SUBSCRIPTION_PLAN_UNAVAILABLE',
      }
    )
    expect(subscriptions.insert).not.toHaveBeenCalled()
    expect(usage.insert).not.toHaveBeenCalled()
  })
})
