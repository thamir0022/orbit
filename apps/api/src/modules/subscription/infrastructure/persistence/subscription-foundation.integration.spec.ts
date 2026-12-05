import { getConnectionToken, MongooseModule } from '@nestjs/mongoose'
import { Test, type TestingModule } from '@nestjs/testing'
import type { Connection } from 'mongoose'
import { Binary, UUID } from 'mongodb'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { TransactionManager } from '@/shared/infrastructure/database/transaction-manager'
import { TRANSACTION_MANAGER } from '@/shared/application'
import { RoleId } from '@/modules/authorization/domain/value-objects/role-id.vo'
import { UserId } from '@/modules/user/domain'
import {
  WorkspaceModel,
  WorkspaceSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace.schema'
import {
  WorkspaceMemberModel,
  WorkspaceMemberSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace-member.schema'
import { WorkspaceRepository } from '@/modules/workspace/infrastructure/persistence/repository/workspace.repository'
import { WorkspaceMemberRepository } from '@/modules/workspace/infrastructure/persistence/repository/workspace-member.repository'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  WORKSPACE_REPOSITORY,
} from '@/modules/workspace/application'
import { ProvisionWorkspaceService } from '@/modules/workspace/application/services/provision-workspace.service'
import { SubscriptionCoreModule } from '../../subscription-core.module'
import { PlanSeeder } from '../../application/plan-seeder'
import {
  WORKSPACE_USAGE_REPOSITORY,
  type IWorkspaceUsageRepository,
} from '../../application/repositories/workspace-usage.repository'
import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '../../application/subscription-entitlement.port'
import {
  MANAGE_SUBSCRIPTION_PLANS,
  type IManageSubscriptionPlans,
} from '../../application/manage-subscription-plans'
import {
  SUBSCRIPTION_PLAN_REPOSITORY,
  type ISubscriptionPlanRepository,
} from '../../application/repositories/subscription-plan.repository'
import { WorkspaceSubscriptionBackfill } from './workspace-subscription-backfill'
import {
  SUBSCRIPTION_WEBHOOK_REPOSITORY,
  type ISubscriptionWebhookRepository,
} from '../../application/repositories/subscription-webhook.repository'
import { SubscriptionWebhook } from '../../domain/entities/subscription-webhook.entity'
import {
  PaymentStatus,
  WebhookStatus,
} from '../../domain/enums/payment-record.enum'
import { SubscriptionPayment } from '../../domain/entities/subscription-payment.entity'
import {
  SUBSCRIPTION_PAYMENT_REPOSITORY,
  type ISubscriptionPaymentRepository,
} from '../../application/repositories/subscription-payment.repository'

const uri = process.env.ORBIT_TEST_MONGO_URI
const replicaSuite = uri ? describe : describe.skip

replicaSuite('subscription foundation on a Mongo replica set', () => {
  let app: TestingModule
  let db: Connection
  const dbName =
    'orbit_subscription_test_' + UuidUtil.generate().replace(/-/g, '')
  beforeAll(async () => {
    app = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri!, {
          dbName,
          autoIndex: false,
          retryAttempts: 0,
        }),
        SubscriptionCoreModule,
        MongooseModule.forFeature([
          { name: WorkspaceModel.name, schema: WorkspaceSchema },
          { name: WorkspaceMemberModel.name, schema: WorkspaceMemberSchema },
        ]),
      ],
      providers: [
        { provide: WORKSPACE_REPOSITORY, useClass: WorkspaceRepository },
        {
          provide: WORKSPACE_MEMBER_REPOSITORY,
          useClass: WorkspaceMemberRepository,
        },
        { provide: TRANSACTION_MANAGER, useClass: TransactionManager },
        WorkspaceSubscriptionBackfill,
        ProvisionWorkspaceService,
      ],
    }).compile()
    db = app.get(getConnectionToken())
    for (const model of Object.values(db.models)) {
      await model.createCollection()
      if (model.modelName !== WorkspaceModel.name) await model.createIndexes()
    }
    await app.get(PlanSeeder).seed()
  }, 30000)

  afterAll(async () => {
    try {
      if (db?.name === dbName) await db.dropDatabase()
    } finally {
      await app?.close()
    }
  })

  it('seeds once and preserves configured prices', async () => {
    const plans = db.collection('subscription_plans')
    await plans.updateOne({ code: 'pro' }, { $set: { monthlyPrice: 150000 } })
    await app.get(PlanSeeder).seed()
    expect(await plans.countDocuments()).toBe(4)
    expect((await plans.findOne({ code: 'pro' }))?.monthlyPrice).toBe(150000)
  })

  it('commits the workspace, owner, subscription and usage together and rolls all four back on failure', async () => {
    const create = app.get(ProvisionWorkspaceService)
    const tx = app.get<TransactionManager>(TRANSACTION_MANAGER)
    const ownerId = UserId.create()
    const roleId = RoleId.create()
    const input = { name: 'Test workspace', slug: 'committed', ownerId }
    const workspace = await tx.executeTransaction((session) =>
      create.create(input, roleId, { session })
    )
    const workspaceId = new UUID(workspace.id.value)
    expect(
      await db
        .collection('workspace_subscriptions')
        .findOne({ workspaceId, id: new UUID(workspace.subscriptionId) })
    ).toMatchObject({ status: 'active' })
    expect(
      await db.collection('workspace_usage').findOne({ workspaceId })
    ).toMatchObject({ members: 1, projects: 0 })
    expect(
      await db.collection('workspace_members').countDocuments({ workspaceId })
    ).toBe(1)
    await expect(
      tx.executeTransaction(async (session) => {
        await create.create({ ...input, slug: 'rollback' }, roleId, { session })
        throw new Error('Abort test transaction')
      })
    ).rejects.toThrow('Abort test transaction')
    for (const collection of [
      'workspaces',
      'workspace_subscriptions',
      'workspace_usage',
      'workspace_members',
    ]) {
      expect(await db.collection(collection).countDocuments()).toBe(1)
    }
  })

  it('backfills historical usage including reservations and keeps records stable across reruns', async () => {
    const workspaceId = new UUID(UuidUtil.generate())
    const owner = new UUID(UuidUtil.generate())
    await db.collection('workspaces').insertOne({
      id: workspaceId,
      ownerId: owner.toString(),
      planId: 'legacy',
      slug: 'legacy',
    })
    await db.collection('projects').insertMany([
      ...Array.from({ length: 4 }, () => ({
        workspaceId,
        deletedAt: null,
        status: 'archived',
      })),
      { workspaceId, deletedAt: new Date() },
      { workspaceId: owner },
    ])
    await db.collection('teams').insertOne({ workspaceId, deletedAt: null })
    await db.collection('workspace_members').insertMany([
      { id: new UUID(), workspaceId, userId: owner, status: 'active' },
      { id: new UUID(), workspaceId, userId: new UUID(), status: 'active' },
      { id: new UUID(), workspaceId, userId: new UUID(), status: 'suspended' },
    ])
    await db.collection('workspace_invitations').insertMany([
      {
        workspaceId,
        status: 'pending',
        expiresAt: new Date(Date.now() + 60000),
      },
      { workspaceId, status: 'pending', expiresAt: new Date(0) },
    ])
    await db.collection('file_storage_usage').insertMany([
      {
        scope: { type: 'workspace', id: workspaceId },
        usedBytes: 120,
        reservedBytes: 30,
      },
      {
        scope: { type: 'user', id: workspaceId },
        usedBytes: 800,
        reservedBytes: 10,
      },
    ])
    const backfill = app.get(WorkspaceSubscriptionBackfill)
    await backfill.run()
    const usage = await db
      .collection('workspace_usage')
      .findOne({ workspaceId })
    expect(usage).toMatchObject({
      projects: 4,
      teams: 1,
      members: 3,
      storageBytes: 120,
      reservedStorageBytes: 30,
    })
    const current = await db
      .collection<{ id: Binary; workspaceId: Binary }>(
        'workspace_subscriptions'
      )
      .findOne({ workspaceId })
    expect(
      await db.collection('workspaces').findOne({ id: workspaceId })
    ).toMatchObject({ subscriptionId: current?.id.toUUID().toString() })
    await backfill.run()
    expect(
      await db.collection('workspace_usage').findOne({ workspaceId })
    ).toEqual(usage)
    expect(
      await db
        .collection('workspace_subscriptions')
        .countDocuments({ workspaceId })
    ).toBe(1)
    // A Phase 1 deployment may already have a usage row that predates live accounting.
    await db.collection('teams').insertOne({ workspaceId, deletedAt: null })
    await backfill.run()
    expect(
      await db.collection('workspace_usage').findOne({ workspaceId })
    ).toMatchObject({ teams: 2, projects: 4 })
  })

  it('isolates payment history by workspace and rejects duplicate provider payments', async () => {
    const payments = app.get<ISubscriptionPaymentRepository>(
      SUBSCRIPTION_PAYMENT_REPOSITORY
    )
    const details = {
      workspaceId: UuidUtil.generate(),
      subscriptionId: UuidUtil.generate(),
      provider: 'test',
      providerPaymentId: 'pay-1',
      providerInvoiceId: 'inv-1',
      amountMinor: 49900,
      currency: 'INR',
      occurredAt: new Date(),
      status: PaymentStatus.SUCCEEDED,
    }
    await payments.insert(SubscriptionPayment.create(details))
    await expect(
      payments.insert(SubscriptionPayment.create(details))
    ).rejects.toMatchObject({ code: 11000 })
    expect(
      (
        await payments.findByProviderPaymentId(
          details.workspaceId,
          'test',
          'pay-1'
        )
      )?.details
    ).toEqual(details)
    expect(
      await payments.findByProviderPaymentId(
        UuidUtil.generate(),
        'test',
        'pay-1'
      )
    ).toBeNull()
  })

  it('deduplicates concurrent webhook deliveries and preserves terminal processing status', async () => {
    const inbox = app.get<ISubscriptionWebhookRepository>(
      SUBSCRIPTION_WEBHOOK_REPOSITORY
    )
    const event = {
      provider: 'test',
      providerEventId: 'evt-1',
      eventType: 'payment.completed',
      occurredAt: new Date(),
    }
    const results = await Promise.all(
      [1, 2, 3].map(() => inbox.record(SubscriptionWebhook.receive(event)))
    )
    expect(new Set(results.map((result) => result.id)).size).toBe(1)
    await inbox.finish('test', 'evt-1', WebhookStatus.PROCESSED)
    expect(await inbox.finish('test', 'evt-1', WebhookStatus.FAILED)).toBe(
      false
    )
    const replay = await inbox.record(SubscriptionWebhook.receive(event))
    expect(replay.details.status).toBe(WebhookStatus.PROCESSED)
  })

  it('creates, edits and deactivates a catalog offer while preserving agreed billing terms', async () => {
    const catalog = app.get<IManageSubscriptionPlans>(MANAGE_SUBSCRIPTION_PLANS)
    const creator = UuidUtil.generate()
    const editor = UuidUtil.generate()
    const starter = (await catalog.list()).find(
      (plan) => plan.code === 'starter'
    )!
    const input = {
      ...starter,
      code: 'custom',
      name: 'Custom',
      displayOrder: 25,
    }
    const plan = await catalog.create(input, creator)
    await expect(catalog.create(input, creator)).rejects.toMatchObject({
      code: 'SUBSCRIPTION_PLAN_ALREADY_EXISTS',
    })
    const agreed = {
      workspaceId: new UUID(),
      planId: new UUID(plan.id),
      id: new UUID(),
      recurringAmountMinor: 49900,
      trialEndsAt: new Date('2027-01-01'),
    }
    await db.collection('workspace_subscriptions').insertOne(agreed)
    const saved = await catalog.update(
      plan.id,
      {
        available: false,
        trialDays: 7,
        monthlyPrice: 75000,
        limits: { teams: null },
        features: { comments: false },
      },
      editor
    )
    expect(saved).toMatchObject({
      id: plan.id,
      available: false,
      trialDays: 7,
      monthlyPrice: 75000,
      annualPrice: 499000,
      limits: { teams: null, projects: 15 },
      features: { comments: false, sprints: true },
    })
    expect(await catalog.get(plan.id)).toEqual(saved)
    expect((await catalog.list()).at(-1)).toEqual(saved)
    expect(
      await db.collection('workspace_subscriptions').findOne({ id: agreed.id })
    ).toMatchObject(agreed)
    const row = await db
      .collection<{ code: string; createdBy: Binary; updatedBy: Binary }>(
        'subscription_plans'
      )
      .findOne({ code: 'custom' })
    expect(row?.createdBy.toUUID().toString()).toBe(creator)
    expect(row?.updatedBy.toUUID().toString()).toBe(editor)
    await expect(
      catalog.update(UuidUtil.generate(), { available: false }, editor)
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION_PLAN_NOT_FOUND' })
  })

  it('edits legacy seed rows and reports a conflict instead of losing a concurrent change', async () => {
    const repo = app.get<ISubscriptionPlanRepository>(
      SUBSCRIPTION_PLAN_REPOSITORY
    )
    const actorId = UuidUtil.generate()
    await db
      .collection('subscription_plans')
      .updateOne({ code: 'business' }, { $unset: { revision: 1 } })
    const original = (await repo.findByCode('business'))!
    await repo.update(original.edit({ description: 'First edit' }), actorId)
    await expect(
      repo.update(original.edit({ available: false }), actorId)
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION_PLAN_EDIT_CONFLICT' })
    const current = await repo.findById(original.id)
    expect(current?.terms.description).toBe('First edit')
    expect(current?.available).toBe(true)
  })

  async function createWorkspace(slug: string) {
    const tx = app.get<TransactionManager>(TRANSACTION_MANAGER)
    const workspace = await tx.executeTransaction((session) =>
      app
        .get(ProvisionWorkspaceService)
        .create(
          { name: slug, slug, ownerId: UserId.create() },
          RoleId.create(),
          { session }
        )
    )
    return workspace.id.value
  }

  it('admits only the available project slots under contention and rolls back failed mutations', async () => {
    const id = await createWorkspace('concurrent-projects')
    const other = await createWorkspace('independent-projects')
    const workspaceId = new UUID(id)
    const quota = app.get<ISubscriptionEntitlementService>(
      SUBSCRIPTION_ENTITLEMENTS
    )
    const tx = app.get<TransactionManager>(TRANSACTION_MANAGER)
    const insertProject = (fail = false) =>
      tx.executeTransaction(
        async (session) => {
          await quota.consume(id, 'projects', 1, { session })
          await db
            .collection('projects')
            .insertOne({ workspaceId }, { session })
          if (fail) throw new Error('Project persistence failed')
        },
        { retryTransient: true }
      )
    await expect(insertProject(true)).rejects.toThrow(
      'Project persistence failed'
    )
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () => insertProject())
    )
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3)
    for (const rejected of results.filter((r) => r.status === 'rejected')) {
      expect(rejected.reason).toMatchObject({
        code: 'SUBSCRIPTION_LIMIT_EXCEEDED',
        httpStatusCode: 409,
        details: {
          entitlement: 'projects',
          currentUsage: 3,
          requestedAmount: 1,
          limit: 3,
        },
      })
    }
    expect(await quota.getUsage(id)).toMatchObject({ projects: 3 })
    expect(await quota.getUsage(other)).toMatchObject({ projects: 0 })
    await expect(
      tx.executeTransaction(
        async (session) => {
          await quota.release(id, 'projects', 1, { session })
          await db
            .collection('projects')
            .deleteOne({ workspaceId }, { session })
          throw new Error('Project deletion failed')
        },
        { retryTransient: true }
      )
    ).rejects.toThrow('Project deletion failed')
    expect(await quota.getUsage(id)).toMatchObject({ projects: 3 })
    expect(
      await db.collection('projects').countDocuments({ workspaceId })
    ).toBe(3)
  })

  it('uses live plan terms for reservations, feature access, unlimited quotas and downgrades', async () => {
    const id = await createWorkspace('live-plan-terms')
    const workspaceId = new UUID(id)
    const quota = app.get<ISubscriptionEntitlementService>(
      SUBSCRIPTION_ENTITLEMENTS
    )
    const tx = app.get<TransactionManager>(TRANSACTION_MANAGER)
    const catalog = app.get<IManageSubscriptionPlans>(MANAGE_SUBSCRIPTION_PLANS)
    const actor = UuidUtil.generate()
    const base = (await catalog.list()).find((p) => p.code === 'starter')!
    const plan = await catalog.create(
      {
        ...base,
        code: 'metered',
        name: 'Metered',
        limits: { ...base.limits, teams: null, storageBytes: 100 },
      },
      actor
    )
    await db
      .collection('workspace_subscriptions')
      .updateOne({ workspaceId }, { $set: { planId: new UUID(plan.id) } })
    await tx.executeTransaction(async (session) => {
      await quota.consume(id, 'teams', 12, { session })
      await quota.consume(id, 'reservedStorageBytes', 100, { session })
      await quota.commitStorage(id, 100, 80, { session })
      await quota.consume(id, 'reservedStorageBytes', 20, { session })
    })
    await expect(quota.checkQuota(id, 'storageBytes', 1)).rejects.toMatchObject(
      {
        details: {
          entitlement: 'storageBytes',
          currentUsage: 100,
          requestedAmount: 1,
          limit: 100,
        },
      }
    )
    await expect(
      tx.executeTransaction(
        (session) => quota.consume(id, 'reservedStorageBytes', 1, { session }),
        { retryTransient: true }
      )
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION_LIMIT_EXCEEDED' })
    expect(await quota.getUsage(id)).toMatchObject({
      storageBytes: 80,
      reservedStorageBytes: 20,
    })
    await catalog.update(
      plan.id,
      { available: false, limits: { teams: 0 }, features: { comments: false } },
      actor
    )
    await expect(quota.requireFeature(id, 'comments')).rejects.toMatchObject({
      code: 'SUBSCRIPTION_FEATURE_UNAVAILABLE',
      httpStatusCode: 403,
    })
    await expect(quota.checkQuota(id, 'teams', 1)).rejects.toMatchObject({
      details: { currentUsage: 12, limit: 0 },
    })
    await tx.executeTransaction((session) =>
      quota.release(id, 'teams', 1, { session })
    )
    expect(await quota.getUsage(id)).toMatchObject({ teams: 11 })
    await db
      .collection('workspace_subscriptions')
      .updateOne({ workspaceId }, { $set: { status: 'expired' } })
    expect((await quota.resolve(id)).plan.code).toBe('free')
    await expect(quota.requireFeature(id, 'comments')).resolves.toBeUndefined()
  })

  it('reclaims an expired invitation in the same transaction as a new seat reservation', async () => {
    const id = await createWorkspace('expired-seat')
    const workspaceId = new UUID(id)
    const quota = app.get<ISubscriptionEntitlementService>(
      SUBSCRIPTION_ENTITLEMENTS
    )
    const tx = app.get<TransactionManager>(TRANSACTION_MANAGER)
    await tx.executeTransaction(async (session) => {
      await quota.consume(id, 'members', 9, { session })
      await db
        .collection('workspace_invitations')
        .insertOne(
          { workspaceId, status: 'pending', expiresAt: new Date(0) },
          { session }
        )
    })
    expect(await quota.getUsage(id)).toMatchObject({ members: 9 })
    await quota.checkQuota(id, 'members', 1)
    await tx.executeTransaction((session) =>
      quota.consume(id, 'members', 1, { session })
    )
    expect(await quota.getUsage(id)).toMatchObject({ members: 10 })
    expect(
      await db.collection('workspace_invitations').findOne({ workspaceId })
    ).toMatchObject({ status: 'expired' })
    await expect(
      tx.executeTransaction(
        (session) => quota.consume(id, 'members', 1, { session }),
        { retryTransient: true }
      )
    ).rejects.toMatchObject({
      code: 'SUBSCRIPTION_LIMIT_EXCEEDED',
      details: { currentUsage: 10, limit: 10 },
    })
  })

  it.each([
    ['active', true, -1, 'free'],
    ['active', true, 1, 'starter'],
    ['trialing', false, -1, 'free'],
    ['trialing', false, 1, 'starter'],
    ['cancelled', false, -1, 'free'],
    ['cancelled', false, 1, 'starter'],
    ['past_due', false, -1, 'starter'],
    ['expired', false, 1, 'free'],
  ] as const)(
    'resolves %s access (scheduled cancellation %s, end offset %i) to %s',
    async (status, cancelAtPeriodEnd, days, expected) => {
      const id = await createWorkspace(
        `period-${status}-${days === 1 ? 'open' : 'ended'}`
      )
      const catalog = app.get<IManageSubscriptionPlans>(
        MANAGE_SUBSCRIPTION_PLANS
      )
      const starter = (await catalog.list()).find((p) => p.code === 'starter')!
      const end = new Date(Date.now() + days * 86_400_000)
      await db.collection('workspace_subscriptions').updateOne(
        { workspaceId: new UUID(id) },
        {
          $set: {
            planId: new UUID(starter.id),
            status,
            cancelAtPeriodEnd,
            billingInterval: 'monthly',
            trialEligible: false,
            trialEndsAt: status === 'trialing' ? end : null,
            currentPeriodStart: new Date(end.getTime() - 30 * 86_400_000),
            currentPeriodEnd: end,
          },
        }
      )
      const quota = app.get<ISubscriptionEntitlementService>(
        SUBSCRIPTION_ENTITLEMENTS
      )
      expect((await quota.resolve(id)).plan.code).toBe(expected)
    }
  )

  it('returns a consistent usage snapshot when another request reclaims expired seats', async () => {
    const id = await createWorkspace('usage-snapshot')
    const workspaceId = new UUID(id)
    const quota = app.get<ISubscriptionEntitlementService>(
      SUBSCRIPTION_ENTITLEMENTS
    )
    const tx = app.get<TransactionManager>(TRANSACTION_MANAGER)
    await tx.executeTransaction(async (session) => {
      await quota.consume(id, 'members', 9, { session })
      await db.collection('workspace_invitations').insertMany(
        Array.from({ length: 5 }, () => ({
          workspaceId,
          status: 'pending',
          expiresAt: new Date(0),
        })),
        { session }
      )
    })
    const repository = app.get<IWorkspaceUsageRepository>(
      WORKSPACE_USAGE_REPOSITORY
    )
    const read = repository.findByWorkspaceId.bind(repository)
    // Complete another reservation between the stored usage read and any follow-up query.
    const interleave = jest
      .spyOn(repository, 'findByWorkspaceId')
      .mockImplementationOnce(async (...args) => {
        const snapshot = await read(...args)
        await tx.executeTransaction((session) =>
          quota.consume(id, 'members', 1, { session })
        )
        return snapshot
      })
    try {
      expect((await quota.getUsage(id)).members).toBe(5)
      expect((await quota.getUsage(id)).members).toBe(6)
    } finally {
      interleave.mockRestore()
    }
  })
})
