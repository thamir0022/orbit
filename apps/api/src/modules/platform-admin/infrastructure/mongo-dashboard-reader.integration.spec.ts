import { randomUUID } from 'node:crypto'
import { UUID } from 'mongodb'
import { createConnection, type Connection } from 'mongoose'
import {
  UserModel,
  UserSchema,
} from '@/modules/user/infrastructure/persistence/schema/user.schema'
import {
  WorkspaceModel,
  WorkspaceSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace.schema'
import { MongoDashboardReader } from './mongo-dashboard-reader'
import {
  WorkspaceMemberModel,
  WorkspaceMemberSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace-member.schema'

const uri = process.env.ORBIT_TEST_MONGO_URI
const mongoSuite = uri ? describe : describe.skip

mongoSuite('dashboard reporting on MongoDB', () => {
  const dbName = 'orbit_dashboard_test_' + randomUUID().replaceAll('-', '')
  let db: Connection
  let reader: MongoDashboardReader
  const ownerId = new UUID()
  const suspendedId = new UUID()
  const deletedId = new UUID()

  beforeAll(async () => {
    db = await createConnection(uri!, { dbName, autoIndex: false }).asPromise()
    reader = new MongoDashboardReader(
      db.model(UserModel.name, UserSchema),
      db.model(WorkspaceModel.name, WorkspaceSchema),
      db.model(WorkspaceMemberModel.name, WorkspaceMemberSchema)
    )
    const createdAt = new Date(Date.now() - 1000)
    await db.collection('users').insertMany(
      Array.from({ length: 12 }, (_, i) => ({
        id: i === 11 ? ownerId : new UUID(),
        displayName: 'User ' + i,
        email: i + '@example.test',
        ...(i < 10 ? { status: 'active', emailVerified: true } : {}),
        ...(i === 2 ? { displayName: 'User [Two]' } : {}),
        ...(i === 9
          ? {
              id: suspendedId,
              status: 'suspended',
              mfaEnabled: true,
              passwordHash: 'test-hash',
              mfaBackupCodes: ['test-code'],
              preferences: { theme: 'dark', notifications: { email: false } },
            }
          : {}),
        createdAt: new Date(createdAt.getTime() - (11 - i) * 1000),
        ...(i === 0 ? { id: deletedId, deletedAt: createdAt } : {}),
      }))
    )
    await db.collection('workspaces').insertMany([
      {
        id: new UUID(),
        name: 'Orbit',
        slug: 'orbit',
        ownerId: ownerId.toString(),
        createdAt,
      },
      {
        id: new UUID(),
        name: 'Archived workspace',
        ownerId: ownerId.toString(),
        createdAt: new Date('2000-12-17T12:30:00Z'),
        deletedAt: createdAt,
      },
    ])
  })
  afterAll(async () => {
    try {
      if (db?.name === dbName) await db.dropDatabase()
    } finally {
      await db?.close()
    }
  })

  it('reads a suspended account with effective preferences and no credential material', async () => {
    const user = await reader.userDetails(suspendedId.toString())
    expect(user).toMatchObject({
      id: suspendedId.toString(),
      status: 'suspended',
      email: '9@example.test',
      mfaEnabled: true,
      preferences: {
        theme: 'dark',
        notifications: { email: false, push: true, inApp: true },
      },
    })
    expect(user).not.toHaveProperty('passwordHash')
    expect(user).not.toHaveProperty('mfaBackupCodes')
  })

  it('hides deleted and missing accounts from the detail view', async () => {
    expect(await reader.userDetails(deletedId.toString())).toBeNull()
    expect(await reader.userDetails(randomUUID())).toBeNull()
  })

  it('updates only submitted profile fields and never edits a deleted user', async () => {
    expect(
      await reader.updateProfile(suspendedId.toString(), {
        firstName: 'Edited',
      })
    ).toBe(true)
    expect(await reader.userDetails(suspendedId.toString())).toMatchObject({
      firstName: 'Edited',
      status: 'suspended',
      email: '9@example.test',
    })
    expect(
      await reader.updateProfile(deletedId.toString(), { status: 'active' })
    ).toBe(false)
  })

  it('counts existing accounts separately from historical sign-ups', async () => {
    const { users, workspaces } = await reader.metrics('last-90-days')
    expect(users.total).toBe(11)
    expect(users.current.reduce((n, point) => n + point.count, 0)).toBe(12)
    expect(workspaces.total).toBe(1)
  })

  it('starts all-time reporting at the first creation across both collections', async () => {
    const { users, workspaces, current } = await reader.metrics('all-time')
    expect(current.start.toISOString()).toBe('2000-12-01T00:00:00.000Z')
    expect(workspaces.current.slice(0, 2)).toEqual([
      { date: '2000-12-01', count: 1 },
      { date: '2001-01-01', count: 0 },
    ])
    expect(users.current[0]).toEqual({ date: '2000-12-01', count: 0 })
    expect(users.current.reduce((n, point) => n + point.count, 0)).toBe(12)
    expect(workspaces.current.reduce((n, point) => n + point.count, 0)).toBe(2)
    expect(users.previous).toEqual([])
  })

  it('returns the latest ten, the remaining page, and the workspace owner', async () => {
    const first = await reader.list('users', 1)
    expect(first.items).toHaveLength(10)
    expect(first.hasMore).toBe(true)
    expect(first.items[0]).toMatchObject({
      id: ownerId.toString(),
      name: 'User 11',
    })
    expect(await reader.list('users', 2)).toMatchObject({
      items: [{ name: 'User 1' }],
      hasMore: false,
    })
    expect(await reader.list('workspaces', 1)).toMatchObject({
      items: [{ name: 'Orbit', detail: 'User 11' }],
      hasMore: false,
    })
  })

  it('paginates the full sorted user directory and clamps the final page', async () => {
    const query = { page: 1, sort: 'name', order: 'asc' } as const
    const first = await reader.listUsers(query)
    expect(first).toMatchObject({ total: 11, page: 1, pageSize: 10 })
    expect(first.items).toHaveLength(10)
    expect(first.items[0].name).toBe('User 1')
    const last = await reader.listUsers({ ...query, page: 30 })
    expect(last).toMatchObject({ page: 2, items: [{ name: 'User [Two]' }] })
  })

  it('matches literal text in names and emails and combines account filters', async () => {
    const query = { page: 1, sort: 'createdAt', order: 'desc' } as const
    const matching = await reader.listUsers({ ...query, search: '[TWO]' })
    expect(matching).toMatchObject({
      total: 1,
      items: [{ name: 'User [Two]' }],
    })
    const filtered = await reader.listUsers({
      ...query,
      search: '@EXAMPLE',
      status: 'suspended',
      verified: true,
    })
    expect(filtered).toMatchObject({
      total: 1,
      items: [{ email: '9@example.test' }],
    })
    const legacy = await reader.listUsers({
      ...query,
      status: 'active',
      verified: false,
    })
    expect(legacy.total).toBe(2)
    expect(legacy.items[0]).toEqual({
      id: ownerId.toString(),
      name: 'User 11',
      email: '11@example.test',
      status: 'active',
      emailVerified: false,
      createdAt: expect.any(Date) as Date,
    })
    await expect(
      reader.listUsers({ ...query, page: 40, search: 'absent' })
    ).resolves.toEqual({
      page: 1,
      pageSize: 10,
      total: 0,
      items: [],
    })
  })

  describe('workspace directory', () => {
    const query = { page: 1, sort: 'slug', order: 'asc' } as const
    const ids = Array.from({ length: 13 }, () => new UUID())
    const createdAt = new Date('2020-01-01')
    const missingOwner = new UUID().toString()

    beforeAll(async () => {
      await db.collection('workspaces').insertMany(
        ids.map((id, i) => ({
          id,
          name: i === 0 ? 'North [HQ]' : 'North',
          slug: i === 0 ? 'north.hq' : 'north-' + String(i).padStart(2, '0'),
          ownerId: i === 0 ? missingOwner : ownerId.toString(),
          createdAt,
          status: i === 0 ? 'suspended' : i === 12 ? 'deleted' : 'active',
        }))
      )
    })

    afterAll(async () => {
      await db.collection('workspaces').deleteMany({ id: { $in: ids } })
    })

    it('returns a complete, stable page across tied sort values and clamps the last page', async () => {
      const sorted = { ...query, sort: 'createdAt' } as const
      const first = await reader.listWorkspaces(sorted)
      expect(first).toMatchObject({ page: 1, pageSize: 10, total: 13 })
      expect(first.items.map((w) => w.id)).toEqual(ids.slice(0, 10).map(String))
      const last = await reader.listWorkspaces({ ...sorted, page: 90 })
      expect(last).toMatchObject({
        page: 2,
        items: [
          { id: ids[10].toString() },
          { id: ids[11].toString() },
          { slug: 'orbit', status: 'active', ownerName: 'User 11' },
        ],
      })
    })

    it('searches literal name and slug text, combines filters, and handles unavailable owners', async () => {
      const item = {
        id: ids[0].toString(),
        name: 'North [HQ]',
        slug: 'north.hq',
        ownerName: 'Unavailable',
        status: 'suspended',
        createdAt,
      }
      for (const search of [' [hq] ', '.HQ']) {
        await expect(
          reader.listWorkspaces({ ...query, search, status: 'suspended' })
        ).resolves.toEqual({
          page: 1,
          pageSize: 10,
          total: 1,
          items: [item],
        })
      }
      await expect(
        reader.listWorkspaces({
          ...query,
          search: '[hq]',
          status: 'active',
          page: 20,
        })
      ).resolves.toEqual({
        page: 1,
        pageSize: 10,
        total: 0,
        items: [],
      })
      const active = await reader.listWorkspaces({
        ...query,
        status: 'active',
        order: 'desc',
      })
      expect(active.total).toBe(12)
      expect(active.items[0].slug).toBe('orbit')
    })
  })

  describe('workspace administration', () => {
    const workspaceId = new UUID()
    const otherId = new UUID()
    const dateDeletedId = new UUID()
    const statusDeletedId = new UUID()
    const joinedAt = new Date('2025-03-10')
    const userIds = Array.from({ length: 11 }, () => new UUID())

    beforeAll(async () => {
      await db.collection('workspaces').insertMany([
        {
          id: workspaceId,
          name: 'Operations',
          slug: 'operations',
          ownerId: ownerId.toString(),
          planId: 'enterprise',
          settings: { defaultHoursPerDay: 6 },
          location: { city: 'Pune' },
          verification: { status: 'verified', method: 'manual' },
        },
        {
          id: otherId,
          slug: 'other',
          name: 'Other',
          ownerId: deletedId.toString(),
        },
        { id: dateDeletedId, deletedAt: joinedAt, name: 'Date deleted' },
        { id: statusDeletedId, status: 'deleted', name: 'Status deleted' },
      ])
      await db.collection('users').insertMany(
        userIds.slice(0, 10).map((id, i) => ({
          id,
          displayName: 'Member ' + i,
          email: i + '@operations.test',
          ...(i === 9 ? { status: 'deleted' } : {}),
        }))
      )
      await db.collection('workspace_members').insertMany([
        ...userIds.map((userId, i) => ({
          workspaceId,
          userId,
          joinedAt,
          status: i === 0 ? 'suspended' : 'active',
        })),
        { workspaceId: otherId, userId: ownerId, joinedAt },
        { workspaceId, userId: ownerId, deletedAt: joinedAt },
        { workspaceId, userId: deletedId, status: 'deleted' },
      ])
    })

    it('reads workspace metadata and fills legacy defaults', async () => {
      await expect(
        reader.workspaceDetails(String(workspaceId))
      ).resolves.toMatchObject({
        id: String(workspaceId),
        ownerName: 'User 11',
        planId: 'enterprise',
        status: 'active',
        settings: { defaultHoursPerDay: 6, defaultWorkingDaysPerWeek: 5 },
        location: { city: 'Pune' },
        contactInfo: {},
        verification: { status: 'verified', method: 'manual' },
      })
      await expect(
        reader.workspaceDetails(String(otherId))
      ).resolves.toMatchObject({
        ownerName: 'Unavailable',
        verification: { status: 'pending' },
      })
    })

    it('atomically patches the selected fields and preserves the permanent slug and other workspaces', async () => {
      await expect(
        reader.updateWorkspace(String(workspaceId), { status: 'suspended' })
      ).resolves.toMatchObject({
        name: 'Operations',
        status: 'suspended',
        slug: 'operations',
      })
      await expect(
        reader.updateWorkspace(String(workspaceId), { name: 'Service Desk' })
      ).resolves.toMatchObject({
        name: 'Service Desk',
        status: 'suspended',
        slug: 'operations',
      })
      expect(await reader.workspaceDetails(String(workspaceId))).toMatchObject({
        name: 'Service Desk',
        status: 'suspended',
        planId: 'enterprise',
      })
      expect(await reader.workspaceDetails(String(otherId))).toMatchObject({
        name: 'Other',
        status: 'active',
      })
    })

    it('rejects reads, member lists and updates on deleted or missing workspaces', async () => {
      for (const id of [dateDeletedId, statusDeletedId, new UUID()]) {
        expect(await reader.workspaceDetails(String(id))).toBeNull()
        expect(await reader.workspaceMembers(String(id), 1)).toBeNull()
        expect(
          await reader.updateWorkspace(String(id), { status: 'active' })
        ).toBeNull()
      }
    })

    it('paginates this workspace’s memberships in stable order and hides unavailable account details', async () => {
      const first = await reader.workspaceMembers(String(workspaceId), 1)
      expect(first).toMatchObject({ page: 1, pageSize: 10, total: 11 })
      expect(first?.items.map((member) => member.userId)).toEqual(
        userIds.slice(1).reverse().map(String)
      )
      for (const member of first!.items.slice(0, 2)) {
        expect(member.name).toBe('Unavailable')
        expect(member.email).toBeUndefined()
      }
      expect(await reader.workspaceMembers(String(workspaceId), 99)).toEqual({
        page: 2,
        pageSize: 10,
        total: 11,
        items: [
          {
            userId: String(userIds[0]),
            email: '0@operations.test',
            name: 'Member 0',
            status: 'suspended',
            joinedAt,
          },
        ],
      })
      expect(await reader.workspaceMembers(String(otherId), 1)).toMatchObject({
        total: 1,
        items: [{ userId: String(ownerId), name: 'User 11' }],
      })
    })
  })
})
