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

const uri = process.env.ORBIT_TEST_MONGO_URI
const mongoSuite = uri ? describe : describe.skip

mongoSuite('dashboard reporting on MongoDB', () => {
  const dbName = 'orbit_dashboard_test_' + randomUUID().replaceAll('-', '')
  let db: Connection
  let reader: MongoDashboardReader
  const ownerId = new UUID()

  beforeAll(async () => {
    db = await createConnection(uri!, { dbName, autoIndex: false }).asPromise()
    reader = new MongoDashboardReader(
      db.model(UserModel.name, UserSchema),
      db.model(WorkspaceModel.name, WorkspaceSchema)
    )
    const createdAt = new Date(Date.now() - 1000)
    await db.collection('users').insertMany(
      Array.from({ length: 12 }, (_, i) => ({
        id: i === 11 ? ownerId : new UUID(),
        displayName: 'User ' + i,
        email: i + '@example.test',
        ...(i < 10 ? { status: 'active', emailVerified: true } : {}),
        ...(i === 2 ? { displayName: 'User [Two]' } : {}),
        ...(i === 9 ? { status: 'suspended' } : {}),
        createdAt: new Date(createdAt.getTime() - (11 - i) * 1000),
        ...(i === 0 ? { deletedAt: createdAt } : {}),
      }))
    )
    await db.collection('workspaces').insertMany([
      {
        id: new UUID(),
        name: 'Orbit',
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
})
