import { ValidationPipe } from '@nestjs/common'
import { GUARDS_METADATA } from '@nestjs/common/constants'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import { SESSION_AUTH_KEY } from '@/shared/presentation/decorators/session-auth.decorator'
import { IS_PUBLIC_KEY } from '@/shared/presentation/decorators/public.decorator'
import { ListUsersQueryDto } from './list-users.query'
import { ListWorkspacesQueryDto } from './list-workspaces.query'
import { PlatformAdminController } from './platform-admin.controller'

describe('platform admin routes', () => {
  const reader = {
    metrics: jest.fn(),
    list: jest.fn(),
    listUsers: jest.fn(),
    userDetails: jest.fn(),
    listWorkspaces: jest.fn(),
  }
  it('requires an access token and the platform administrator role', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, PlatformAdminController)
    ).toContain(PlatformAdminGuard)
    for (const target of [
      PlatformAdminController,
      // Nest attaches route metadata to the original unbound method.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      PlatformAdminController.prototype.me,
      // eslint-disable-next-line @typescript-eslint/unbound-method
      PlatformAdminController.prototype.users,
      // eslint-disable-next-line @typescript-eslint/unbound-method
      PlatformAdminController.prototype.userDetails,
      // eslint-disable-next-line @typescript-eslint/unbound-method
      PlatformAdminController.prototype.workspaces,
    ]) {
      expect(Reflect.getMetadata(SESSION_AUTH_KEY, target)).toBeUndefined()
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, target)).toBeUndefined()
    }
  })

  it('loads the profile for the authenticated actor', async () => {
    const profile = { user: { id: 'admin' } }
    const getCurrentUser = { execute: jest.fn().mockResolvedValue(profile) }
    const controller = new PlatformAdminController(getCurrentUser, reader)
    await expect(controller.me('admin')).resolves.toBe(profile)
    expect(getCurrentUser.execute).toHaveBeenCalledWith({ userId: 'admin' })
  })

  it('reports a missing directory account as not found', async () => {
    reader.userDetails.mockResolvedValueOnce(null)
    const controller = new PlatformAdminController(
      { execute: jest.fn() },
      reader
    )
    await expect(controller.userDetails('missing')).rejects.toMatchObject({
      httpStatusCode: 404,
    })
  })

  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  })
  const metadata = { type: 'query', metatype: ListUsersQueryDto } as const

  it('defaults the first page to newest first and treats both statuses as unrestricted', async () => {
    const controller = new PlatformAdminController(
      { execute: jest.fn() },
      reader
    )
    const query = (await pipe.transform(
      { status: 'suspended,active', verified: 'false' },
      metadata
    )) as ListUsersQueryDto
    await controller.users(query)
    expect(reader.listUsers).toHaveBeenCalledWith({
      page: 1,
      order: 'desc',
      sort: 'createdAt',
      status: undefined,
      verified: false,
    })
  })

  it.each([
    { page: '0' },
    { page: '1.5' },
    { sort: 'passwordHash' },
    { order: 'unknown' },
    { status: 'deleted' },
    { verified: 'yes' },
    { pageSize: '100' },
  ])('rejects invalid directory query %j', async (query) => {
    await expect(pipe.transform(query, metadata)).rejects.toThrow()
  })

  const workspaceMetadata = {
    type: 'query',
    metatype: ListWorkspacesQueryDto,
  } as const
  it.each([
    ['active', 'active'],
    ['suspended', 'suspended'],
    ['active,suspended', undefined],
    ['suspended,active', undefined],
  ])(
    'normalizes workspace status %s and applies directory defaults',
    async (status, expected) => {
      const controller = new PlatformAdminController(
        { execute: jest.fn() },
        reader
      )
      const query = (await pipe.transform(
        { status },
        workspaceMetadata
      )) as ListWorkspacesQueryDto
      await controller.workspaces(query)
      expect(reader.listWorkspaces).toHaveBeenCalledWith({
        page: 1,
        order: 'desc',
        sort: 'createdAt',
        status: expected,
      })
    }
  )

  it.each([
    { page: '0' },
    { status: 'deleted' },
    { sort: 'email' },
    { verified: 'false' },
    { order: 'unknown' },
  ])('rejects invalid workspace query %j', async (query) => {
    await expect(pipe.transform(query, workspaceMetadata)).rejects.toThrow()
  })
})
