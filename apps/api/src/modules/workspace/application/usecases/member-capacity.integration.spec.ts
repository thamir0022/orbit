import { Test, type TestingModule } from '@nestjs/testing'
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose'
import type { Connection } from 'mongoose'
import { UUID } from 'mongodb'
import { TransactionManager } from '@/shared/infrastructure/database/transaction-manager'
import { TRANSACTION_MANAGER } from '@/shared/application'
import { APPLICATION_EVENT_PUBLISHER } from '@/shared/application/events/application-event-publisher.port'
import { AuthProvider, Email, User } from '@/modules/user/domain'
import {
  USER_REPOSITORY,
  type IUserRepository,
} from '@/modules/user/application'
import {
  UserModel,
  UserSchema,
} from '@/modules/user/infrastructure/persistence/schema/user.schema'
import { UserRepository } from '@/modules/user/infrastructure/persistence/repository/user.repository'
import {
  ROLE_REPOSITORY,
  type IRoleRepository,
} from '@/modules/authorization/application/repositories/role.repository'
import { ROLE_PERMISSION_REPOSITORY } from '@/modules/authorization/application/repositories/role-permission.repository'
import { RoleName } from '@/modules/authorization/domain/value-objects/role-name.vo'
import { SystemRole } from '@/modules/authorization/domain/enums/system-role.enum'
import { Role } from '@/modules/authorization/domain/entities/role.entity'
import {
  RoleModel,
  RoleSchema,
} from '@/modules/authorization/infrastructure/schemas/role.schema'
import { MongoRoleRepository } from '@/modules/authorization/infrastructure/repositories/role.repository'
import { RoleScope } from '@/modules/authorization/domain/enums/role-scope.enum'
import { AUTH_SERVICE } from '@/modules/authentication/application/services/auth.service.interface'
import { CompleteRegistrationUseCase } from '@/modules/authentication/application/usecases/complete-registration.usecase'
import { SignUpCompleteUseCase } from '@/modules/authentication/application/usecases/sign-up-complete.usecase'
import { MAIL_SERVICE } from '@/modules/mail/domain/ports/mail-service.port'
import { SubscriptionCoreModule } from '@/modules/subscription/subscription-core.module'
import { PlanSeeder } from '@/modules/subscription/application/plan-seeder'
import { WorkspaceMemberStatus, WorkspaceId } from '../../domain'
import {
  WorkspaceInvitationModel,
  WorkspaceInvitationSchema,
} from '../../infrastructure/persistence/schema/workspace-invitation.schema'
import {
  WorkspaceMemberModel,
  WorkspaceMemberSchema,
} from '../../infrastructure/persistence/schema/workspace-member.schema'
import {
  WorkspaceModel,
  WorkspaceSchema,
} from '../../infrastructure/persistence/schema/workspace.schema'
import { workspaceProviders } from '../../infrastructure/providers/workspace.providers'
import {
  PROVISION_WORKSPACE,
  ProvisionWorkspaceService,
} from '../services/provision-workspace.service'
import {
  WORKSPACE_REPOSITORY,
  type IWorkspaceRepository,
} from '../repository/workspace.repository.interface'
import { WorkspaceMemberAccessService } from '../services/workspace-member-access.service'
import { WorkspaceMemberCapacityService } from '../services/workspace-member-capacity.service'
import { RedeemWorkspaceInvitationService } from '../services/redeem-workspace-invitation.service'
import { WORKSPACE_INVITATION_SERVICE } from '../services/workspace-invitation.service.interface'
import { InviteWorkspaceMemberUseCase } from './invite-workspace-member.usecase'
import { AcceptWorkspaceInvitationUseCase } from './accept-workspace-invitation.usecase'
import { DeclineWorkspaceInvitationUseCase } from './decline-workspace-invitation.usecase'
import { UpdateWorkspaceMemberUsecase } from './update-workspace-member.usecase'
import { RemoveWorkspaceMemberUseCase } from './remove-workspace-member.usecase'
import { CreateWorkspaceUseCase } from './create-workspace.usecase'
import { GetWorkspaceInvitationUseCase } from './get-workspace-invitation.usecase'

const uri = process.env.ORBIT_TEST_MONGO_URI
const replicaSuite = uri ? describe : describe.skip

replicaSuite('workspace membership capacity on a Mongo replica set', () => {
  let app: TestingModule
  let db: Connection
  let workspaceId: string
  let workspaceSlug: string
  let owner: User
  let known: User
  const admin = Role.create({
    name: RoleName.create(SystemRole.WORKSPACE_ADMIN).value,
    scope: RoleScope.WORKSPACE,
    isPredefined: true,
  })
  const member = Role.create({
    name: RoleName.create(SystemRole.MEMBER).value,
    scope: RoleScope.WORKSPACE,
    isPredefined: true,
  })
  const dbName =
    'orbit_member_capacity_' + new UUID().toHexString().replaceAll('-', '')
  const mail = {
    sendWorkspaceInvitationEmail: jest.fn<
      void,
      [string, { invitationUrl: string }]
    >(),
  }
  const registrationEmail = 'registered@example.org'
  const tokenService = {
    generateToken: () => new UUID().toHexString(),
    hashToken: (token: string) => token,
    buildInvitationUrl: (token: string) => token,
  }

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
          {
            name: WorkspaceInvitationModel.name,
            schema: WorkspaceInvitationSchema,
          },
          { name: UserModel.name, schema: UserSchema },
          { name: RoleModel.name, schema: RoleSchema },
        ]),
      ],
      providers: [
        ...workspaceProviders,
        { provide: PROVISION_WORKSPACE, useClass: ProvisionWorkspaceService },
        CreateWorkspaceUseCase,
        SignUpCompleteUseCase,
        GetWorkspaceInvitationUseCase,
        WorkspaceMemberAccessService,
        WorkspaceMemberCapacityService,
        RedeemWorkspaceInvitationService,
        InviteWorkspaceMemberUseCase,
        AcceptWorkspaceInvitationUseCase,
        DeclineWorkspaceInvitationUseCase,
        CompleteRegistrationUseCase,
        UpdateWorkspaceMemberUsecase,
        RemoveWorkspaceMemberUseCase,
        { provide: TRANSACTION_MANAGER, useClass: TransactionManager },
        { provide: USER_REPOSITORY, useClass: UserRepository },
        { provide: WORKSPACE_INVITATION_SERVICE, useValue: tokenService },
        {
          provide: ROLE_PERMISSION_REPOSITORY,
          useValue: { findPermissionKeysByRoleId: () => [] },
        },
        { provide: ROLE_REPOSITORY, useClass: MongoRoleRepository },
        { provide: MAIL_SERVICE, useValue: mail },
        {
          provide: APPLICATION_EVENT_PUBLISHER,
          useValue: { publish: jest.fn(), publishAndWait: jest.fn() },
        },
        {
          provide: AUTH_SERVICE,
          useValue: {
            getOnboardingState: (token: string) => ({
              email:
                token === 'new-workspace'
                  ? 'new-owner@example.org'
                  : registrationEmail,
              firstName: 'Test',
              lastName: 'Owner',
              passwordHash: 'hashed-password',
              isEmailVerified: true,
            }),
            getWorkspaceAdminRoleId: () => admin.id,
            hashPassword: () => 'hashed-password',
            completeOnboardingFlow: jest.fn(),
            generateSecureToken: () => 'jti',
            createSession: () => 'sid',
            createRefreshToken: () => 'refresh-token',
            extractTokenExpiry: () => new Date(),
          },
        },
      ],
    }).compile()
    db = app.get(getConnectionToken())
    for (const model of Object.values(db.models)) {
      await model.createCollection()
      if (model.modelName !== WorkspaceModel.name) await model.createIndexes()
    }
    await app.get(PlanSeeder).seed()
    const roles = app.get<IRoleRepository>(ROLE_REPOSITORY)
    await roles.save(admin)
    await roles.save(member)
    await db
      .collection('subscription_plans')
      .updateOne({ code: 'free' }, { $set: { 'limits.members': 2 } })
    const users = app.get<IUserRepository>(USER_REPOSITORY)
    const makeUser = (email: string) =>
      User.create({
        firstName: 'Test',
        lastName: 'User',
        email: Email.create(email).value,
        emailVerified: true,
        authProvider: AuthProvider.EMAIL,
      })
    owner = makeUser('owner@example.org')
    known = makeUser('known@example.org')
    await users.save(owner)
    await users.save(known)
  }, 30000)

  afterAll(async () => {
    try {
      if (db?.name === dbName) await db.dropDatabase()
    } finally {
      await app?.close()
    }
  })

  beforeEach(async () => {
    mail.sendWorkspaceInvitationEmail.mockClear()
    workspaceSlug = WorkspaceId.create().value
    const { workspace } = await app.get(CreateWorkspaceUseCase).execute({
      name: 'Capacity test',
      slug: workspaceSlug,
      userId: owner.userId.value,
    })
    workspaceId = workspace.id
  })

  const invite = (email: string, invitedBy = owner.userId.value) =>
    app
      .get(InviteWorkspaceMemberUseCase)
      .execute({ email, invitedBy, workspaceId, roleId: member.id.value })
  const token = (email: string) =>
    mail.sendWorkspaceInvitationEmail.mock.calls.find(
      (call) => call[0] === email
    )![1].invitationUrl
  const accept = (email: string) =>
    app
      .get(AcceptWorkspaceInvitationUseCase)
      .execute({ token: token(email), userId: known.userId.value })
  const usage = async () =>
    (
      await db
        .collection('workspace_usage')
        .findOne({ workspaceId: new UUID(workspaceId) })
    )?.members as number
  const expire = (email: string) =>
    db
      .collection('workspace_invitations')
      .updateOne(
        { workspaceId: new UUID(workspaceId), email, status: 'pending' },
        { $set: { expiresAt: new Date(0) } }
      )
  const change = (status: WorkspaceMemberStatus) => {
    const update = app.get(UpdateWorkspaceMemberUsecase)
    return update.execute({
      workspaceId,
      actorId: owner.userId.value,
      memberId: known.userId.value,
      status,
    })
  }
  const remove = (memberId: string) =>
    app
      .get(RemoveWorkspaceMemberUseCase)
      .execute({ workspaceId, actorId: owner.userId.value, memberId })

  it('authorizes before reserving, and admits exactly one concurrent invitation to the last seat', async () => {
    await expect(
      invite('denied@example.org', known.userId.value)
    ).rejects.toMatchObject({ code: 'WORKSPACE_MEMBER_ACCESS_DENIED' })
    const attempts = await Promise.allSettled([
      invite('one@example.org'),
      invite('two@example.org'),
    ])
    expect(attempts.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(attempts.find((x) => x.status === 'rejected')).toMatchObject({
      reason: { code: 'SUBSCRIPTION_LIMIT_EXCEEDED' },
    })
    expect(mail.sendWorkspaceInvitationEmail).toHaveBeenCalledTimes(1)
    expect(await usage()).toBe(2)
  })

  it('provisions a Free subscription and a single workspace-admin seat on both creation paths', async () => {
    const signup = await app.get(SignUpCompleteUseCase).execute({
      name: 'First workspace',
      slug: WorkspaceId.create().value,
      registrationToken: 'new-workspace',
      clientInfo: { ipAddress: '127.0.0.1', userAgent: 'jest' },
    })
    const free = await db
      .collection<{ id: UUID; code: string }>('subscription_plans')
      .findOne({ code: 'free' })
    for (const slug of [workspaceSlug, signup.slug]) {
      const space = await db
        .collection<{
          id: UUID
          slug: string
          planId: string
          subscriptionId: string
          ownerId: string
        }>('workspaces')
        .findOne({ slug })
      expect(space?.planId).toBe(free?.id.toUUID().toString())
      const id = space!.id
      const subscription = await db
        .collection<{ id: UUID; workspaceId: UUID }>('workspace_subscriptions')
        .findOne({ workspaceId: id })
      expect(space?.subscriptionId).toBe(subscription?.id.toUUID().toString())
      expect(
        await db
          .collection('workspace_members')
          .countDocuments({ workspaceId: id })
      ).toBe(1)
      expect(
        await db.collection('workspace_members').countDocuments({
          workspaceId: id,
          userId: new UUID(space!.ownerId),
          roleId: new UUID(admin.id.value),
        })
      ).toBe(1)
      expect(
        await db.collection('workspace_usage').findOne({ workspaceId: id })
      ).toMatchObject({ members: 1 })
    }
  })

  it('previews a workspace custom role and rejects it if the role belongs to a different workspace', async () => {
    const role = Role.create({
      name: RoleName.create('Design lead').value,
      scope: RoleScope.WORKSPACE,
      workspaceId: WorkspaceId.fromString(workspaceId),
      isPredefined: false,
    })
    await app.get<IRoleRepository>(ROLE_REPOSITORY).save(role)
    await app.get(InviteWorkspaceMemberUseCase).execute({
      email: known.email.value,
      invitedBy: owner.userId.value,
      workspaceId,
      roleId: role.id.value,
    })
    const preview = () =>
      app
        .get(GetWorkspaceInvitationUseCase)
        .execute({ token: token(known.email.value) })
    await expect(preview()).resolves.toMatchObject({
      workspaceSlug,
      roleName: 'Design lead',
    })
    await db
      .collection('roles')
      .updateOne(
        { id: new UUID(role.id.value) },
        { $set: { workspaceId: WorkspaceId.create().value } }
      )
    await expect(preview()).rejects.toMatchObject({ code: 'ROLE_NOT_FOUND' })
  })

  it('replaces an expired reservation and exchanges it for a new account exactly once', async () => {
    await invite(registrationEmail)
    await expire(registrationEmail)
    mail.sendWorkspaceInvitationEmail.mockClear()
    await invite(registrationEmail)
    expect(await usage()).toBe(2)
    const input = {
      registrationToken: 'verified',
      invitationToken: token(registrationEmail),
      firstName: 'New',
      lastName: 'Member',
      password: 'Passphrase123!',
      clientInfo: { ipAddress: '127.0.0.1', userAgent: 'jest' },
    }
    await expect(
      app.get(CompleteRegistrationUseCase).execute(input)
    ).resolves.toMatchObject({ refreshToken: 'refresh-token' })
    await expect(
      app.get(CompleteRegistrationUseCase).execute(input)
    ).rejects.toBeDefined()
    expect(await usage()).toBe(2)
    expect(
      await db
        .collection('workspace_members')
        .countDocuments({ workspaceId: new UUID(workspaceId) })
    ).toBe(2)
  })

  it('releases exactly one reserved seat on concurrent declines and rejects later redemption', async () => {
    const email = known.email.value
    await invite(email)
    const input = { token: token(email) }
    const decline = app.get(DeclineWorkspaceInvitationUseCase)
    const attempts = await Promise.allSettled([
      decline.execute(input),
      decline.execute(input),
    ])
    expect(
      attempts.filter((result) => result.status === 'fulfilled')
    ).toHaveLength(1)
    expect(
      attempts.find((result) => result.status === 'rejected')
    ).toMatchObject({
      reason: { code: 'WORKSPACE_INVITATION_DECLINED' },
    })
    await expect(accept(email)).rejects.toMatchObject({
      code: 'WORKSPACE_INVITATION_DECLINED',
    })
    await expect(
      app.get(GetWorkspaceInvitationUseCase).execute(input)
    ).rejects.toMatchObject({
      code: 'WORKSPACE_INVITATION_DECLINED',
    })
    expect(await usage()).toBe(1)
    await invite(email)
    expect(await usage()).toBe(2)
  })

  it('rolls back a decline when its reserved seat cannot be released', async () => {
    const email = known.email.value
    await invite(email)
    await db
      .collection('workspace_usage')
      .deleteOne({ workspaceId: new UUID(workspaceId) })
    const input = { token: token(email) }
    await expect(
      app.get(DeclineWorkspaceInvitationUseCase).execute(input)
    ).rejects.toMatchObject({
      code: 'SUBSCRIPTION_DATA_UNAVAILABLE',
    })
    await expect(
      app.get(GetWorkspaceInvitationUseCase).execute(input)
    ).resolves.toMatchObject({ workspaceSlug })
  })

  it('reuses the reserved seat on signed-in acceptance, releases and reacquires on status transitions, and keeps the owner counted', async () => {
    await invite(known.email.value)
    const accepts = await Promise.allSettled([
      accept(known.email.value),
      accept(known.email.value),
    ])
    expect(accepts.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(accepts.find((x) => x.status === 'rejected')).toMatchObject({
      reason: { code: 'WORKSPACE_INVITATION_ALREADY_ACCEPTED' },
    })
    await Promise.all([
      change(WorkspaceMemberStatus.SUSPENDED),
      change(WorkspaceMemberStatus.SUSPENDED),
    ])
    expect(await usage()).toBe(1)
    const workspaces = app.get<IWorkspaceRepository>(WORKSPACE_REPOSITORY)
    await expect(
      workspaces.findActiveContextBySlug({
        slug: workspaceSlug,
        userId: known.userId,
      })
    ).resolves.toBeNull()
    await expect(
      workspaces.findActiveContext({ workspaceId, userId: known.userId.value })
    ).resolves.toBeNull()
    await invite('reserved@example.org')
    await expect(change(WorkspaceMemberStatus.ACTIVE)).rejects.toMatchObject({
      code: 'SUBSCRIPTION_LIMIT_EXCEEDED',
    })
    await expire('reserved@example.org')
    await change(WorkspaceMemberStatus.ACTIVE)
    expect(await usage()).toBe(2)
    const context = await workspaces.findActiveContextBySlug({
      slug: workspaceSlug,
      userId: known.userId,
    })
    expect(context?.workspace.id.value).toBe(workspaceId)
    expect(context?.roleId).toBe(member.id.value)
    const byId = await workspaces.findActiveContext({
      workspaceId,
      userId: known.userId.value,
    })
    expect(byId?.roleId).toBe(member.id.value)
    const removals = await Promise.allSettled([
      remove(known.userId.value),
      remove(known.userId.value),
    ])
    expect(removals.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(await usage()).toBe(1)
    await remove(owner.userId.value)
    expect(await usage()).toBe(1)
  })
})
