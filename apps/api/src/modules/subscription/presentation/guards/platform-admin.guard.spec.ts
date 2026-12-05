import { GUARDS_METADATA } from '@nestjs/common/constants'
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host'
import type { UserRoleRepository } from '@/modules/authorization/application/repositories/user-role.repository'
import { SubscriptionPlanController } from '../controllers/subscription-plan.controller'
import { PlatformAdminGuard } from './platform-admin.guard'

const actorId = '01934567-8901-7000-8000-000000000001'
const admin = {
  name: 'platform_admin',
  scope: 'system',
  status: 'active',
  isPredefined: true,
}

describe('platform plan authorization', () => {
  const findRoleDetailsByUserId = jest.fn()
  const guard = new PlatformAdminGuard({
    findRoleDetailsByUserId,
  } as unknown as UserRoleRepository)
  const context = new ExecutionContextHost([{ auth: { userId: actorId } }])

  it('protects every plan route with the global-role check', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, SubscriptionPlanController)
    ).toContain(PlatformAdminGuard)
  })
  it('requires a verified identity', async () => {
    await expect(
      guard.canActivate(new ExecutionContextHost([{}]))
    ).rejects.toMatchObject({ status: 401 })
  })
  it.each([
    null,
    { ...admin, scope: 'workspace' },
    { ...admin, status: 'inactive' },
    { ...admin, name: 'member' },
    { ...admin, isPredefined: false },
  ])(
    'denies access without an active system admin assignment',
    async (roleDetails) => {
      findRoleDetailsByUserId.mockResolvedValue(roleDetails && { roleDetails })
      await expect(guard.canActivate(context)).rejects.toMatchObject({
        status: 403,
      })
    }
  )
  it('accepts the predefined system administrator assignment', async () => {
    findRoleDetailsByUserId.mockResolvedValue({ roleDetails: admin })
    await expect(guard.canActivate(context)).resolves.toBe(true)
    expect(findRoleDetailsByUserId).toHaveBeenCalledWith(
      expect.objectContaining({ value: actorId })
    )
  })
})
