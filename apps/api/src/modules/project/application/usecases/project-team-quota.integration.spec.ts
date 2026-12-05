import { Test, type TestingModule } from '@nestjs/testing'
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose'
import { UUID } from 'mongodb'
import type { Connection } from 'mongoose'
import { TRANSACTION_MANAGER } from '@/shared/application'
import { TransactionManager } from '@/shared/infrastructure/database/transaction-manager'
import { UserId } from '@/modules/user/domain'
import { RoleId } from '@/modules/authorization/domain/value-objects/role-id.vo'
import { PlanSeeder } from '@/modules/subscription/application/plan-seeder'
import { SubscriptionCoreModule } from '@/modules/subscription/subscription-core.module'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  WORKSPACE_REPOSITORY,
} from '@/modules/workspace/application'
import { ProvisionWorkspaceService } from '@/modules/workspace/application/services/provision-workspace.service'
import {
  WorkspaceMemberModel,
  WorkspaceMemberSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace-member.schema'
import {
  WorkspaceModel,
  WorkspaceSchema,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace.schema'
import { WorkspaceMemberRepository } from '@/modules/workspace/infrastructure/persistence/repository/workspace-member.repository'
import { WorkspaceRepository } from '@/modules/workspace/infrastructure/persistence/repository/workspace.repository'
import {
  TeamModel,
  TeamSchema,
} from '@/modules/team/infrastructure/persistance/schemas/team.schema'
import {
  TeamMemberModel,
  TeamMemberSchema,
} from '@/modules/team/infrastructure/persistance/schemas/team-member.schema'
import { teamProviders } from '@/modules/team/infrastructure/providers/team.providers'
import { TEAM_ACCESS_SERVICE } from '@/modules/team/application/services/team-access.service.interface'
import { TeamAccessService } from '@/modules/team/application/services/team-access.service'
import { CreateTeamUseCase } from '@/modules/team/application/usecases/create-team.usecase'
import { DeleteTeamUseCase } from '@/modules/team/application/usecases/delete-team.usecase'
import { UpdateTeamUseCase } from '@/modules/team/application/usecases/update-team.usecase'
import { TeamStatus } from '@/modules/team/domain/enums/team-status.enum'
import {
  ProjectModel,
  ProjectSchema,
} from '../../infrastructure/persistance/mongoose/schemas/project.schema'
import { Projectproviders } from '../../infrastructure/providers/project.providers'
import { ProjectStatus } from '../../domain/enums/project-status.enum'
import { CreateProjectUseCase } from './create-project'
import { DeleteProjectUseCase } from './delete-project'
import { UpdateProjectUseCase } from './update-project'

const uri = process.env.ORBIT_TEST_MONGO_URI
const replicaSuite = uri ? describe : describe.skip

replicaSuite('project and team lifecycle quota on MongoDB', () => {
  let app: TestingModule
  let db: Connection
  const dbName =
    'orbit_resource_quota_' + new UUID().toHexString().replaceAll('-', '')
  const actor = UserId.create()

  beforeAll(async () => {
    app = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri!, {
          dbName,
          autoIndex: false,
          retryAttempts: 0,
        }),
        MongooseModule.forFeature([
          { name: WorkspaceModel.name, schema: WorkspaceSchema },
          { name: WorkspaceMemberModel.name, schema: WorkspaceMemberSchema },
          { name: TeamModel.name, schema: TeamSchema },
          { name: TeamMemberModel.name, schema: TeamMemberSchema },
          { name: ProjectModel.name, schema: ProjectSchema },
        ]),
        SubscriptionCoreModule,
      ],
      providers: [
        ...Projectproviders,
        ...teamProviders,
        { provide: WORKSPACE_REPOSITORY, useClass: WorkspaceRepository },
        {
          provide: WORKSPACE_MEMBER_REPOSITORY,
          useClass: WorkspaceMemberRepository,
        },
        { provide: TRANSACTION_MANAGER, useClass: TransactionManager },
        { provide: TEAM_ACCESS_SERVICE, useClass: TeamAccessService },
        ProvisionWorkspaceService,
        CreateProjectUseCase,
        UpdateProjectUseCase,
        DeleteProjectUseCase,
        CreateTeamUseCase,
        UpdateTeamUseCase,
        DeleteTeamUseCase,
      ],
    }).compile()
    db = app.get(getConnectionToken())
    for (const model of Object.values(db.models)) {
      await model.createCollection()
      if (model.modelName !== WorkspaceModel.name) await model.createIndexes()
    }
    await app.get(PlanSeeder).seed()
    await db
      .collection('users')
      .insertOne({ id: new UUID(actor.value), displayName: 'Owner' })
  }, 30000)

  afterAll(async () => {
    try {
      if (db?.name === dbName) await db.dropDatabase()
    } finally {
      await app?.close()
    }
  })

  it.each(['projects', 'teams'] as const)(
    'counts archived %s and releases a deleted resource exactly once',
    async (resource) => {
      const workspace = await app
        .get<TransactionManager>(TRANSACTION_MANAGER)
        .executeTransaction((session) =>
          app
            .get(ProvisionWorkspaceService)
            .create(
              { name: resource, slug: resource, ownerId: actor },
              RoleId.create(),
              { session }
            )
        )
      const scope = { workspaceId: workspace.id.value, actorId: actor.value }
      const workspaceId = new UUID(scope.workspaceId)
      const create = (name: string) =>
        resource === 'projects'
          ? app
              .get(CreateProjectUseCase)
              .execute({ ...scope, name })
              .then((result) => result.project.key)
          : app
              .get(CreateTeamUseCase)
              .execute({ ...scope, name, leadId: actor.value })
              .then((result) => result.team.key)
      const archive = (key: string) =>
        resource === 'projects'
          ? app
              .get(UpdateProjectUseCase)
              .execute({ ...scope, key, status: ProjectStatus.ARCHIVED })
          : app
              .get(UpdateTeamUseCase)
              .execute({ ...scope, key, status: TeamStatus.ARCHIVED })
      const remove = (key: string) =>
        resource === 'projects'
          ? app.get(DeleteProjectUseCase).execute({ ...scope, projectKey: key })
          : app.get(DeleteTeamUseCase).execute({
              workspaceId: scope.workspaceId,
              userId: actor.value,
              key,
            })
      const assertUsage = async (expected: number) => {
        expect(
          await db.collection('workspace_usage').findOne({ workspaceId })
        ).toMatchObject({ [resource]: expected })
        expect(
          await db
            .collection(resource)
            .countDocuments({ workspaceId, deletedAt: null })
        ).toBe(expected)
      }

      const key = await create('Alpha')
      await create('Bravo')
      await create('Charlie')
      await archive(key)
      expect(
        await db.collection(resource).findOne({ workspaceId, key })
      ).toMatchObject({ status: 'archived', deletedAt: null })
      await expect(create('Delta')).rejects.toMatchObject({
        code: 'SUBSCRIPTION_LIMIT_EXCEEDED',
        details: {
          entitlement: resource,
          requestedAmount: 1,
          currentUsage: 3,
          limit: 3,
        },
      })
      await assertUsage(3)

      const results = await Promise.allSettled([remove(key), remove(key)])
      expect(
        results.filter((result) => result.status === 'fulfilled')
      ).toHaveLength(1)
      expect(
        results.find((result) => result.status === 'rejected')
      ).toMatchObject({
        reason: {
          code:
            resource === 'projects' ? 'PROJECT_NOT_FOUND' : 'TEAM_NOT_FOUND',
        },
      })
      await assertUsage(2)
      const deleted = await db
        .collection(resource)
        .findOne({ workspaceId, key })
      expect(deleted?.deletedAt).toBeInstanceOf(Date)
      await create('Delta')
      await assertUsage(3)
    },
    30000
  )
})
