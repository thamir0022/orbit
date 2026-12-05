import { Test, type TestingModule } from '@nestjs/testing'
import { TRANSACTION_MANAGER } from '@/shared/application'
import { UuidUtil } from '@/shared/utils/uuid.util'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import { WORKSPACE_REPOSITORY } from '@/modules/workspace/application'
import { WorkspaceStatus } from '@/modules/workspace/domain'
import { TEAM_REPOSITORY } from '@/modules/team/application/ports/team-repository.port'
import { TEAM_ACCESS_SERVICE } from '@/modules/team/application/services/team-access.service.interface'
import { CreateWorkItemUseCase } from '@/modules/workitem/application/usecases/create-work-item/create-work-item.use-case'
import { CreateDocumentUseCase } from '@/modules/document/application/usecases/create-document/create-document.usecase'
import { CreateSprintUseCase } from '@/modules/sprint/application/usecases/create-sprint/create-sprint.use-case'
import { CreateCommentUseCase } from '@/modules/comment/application/usecases/create-comment/create-comment.usecase'
import { COMMENT_ACCESS_SERVICE } from '@/modules/comment/application/services/comment-access.service'
import { CommentTargetType } from '@/modules/comment/domain/enums/comment-target-type.enum'
import { CreateNotificationUseCase } from '@/modules/notification/application/use-cases/create-notification.use-case'
import { NotificationType } from '@/modules/notification/domain/enums/notification-type.enum'
import { SUBSCRIPTION_ENTITLEMENTS } from './subscription-entitlement.port'
import type { PlanFeatures } from '../domain/value-objects/plan-terms.vo'

describe('workspace feature flags at the creation entry points', () => {
  const workspaceId = UuidUtil.generate()
  const actorId = UuidUtil.generate()
  const teamId = UuidUtil.generate()
  const context = { workspaceId, actorId }
  const content = { type: 'doc', content: [] } as const
  const notification = {
    recipientId: actorId,
    eventId: UuidUtil.generate(),
    type: NotificationType.SYSTEM_WELCOME,
    title: 'Welcome',
    message: 'Welcome to Orbit',
  }
  let app: TestingModule
  const persist = jest.fn()
  const requireFeature = jest.fn((id: string, feature: keyof PlanFeatures) => {
    if (id !== workspaceId) throw new Error('Unexpected workspace')
    throw new DomainException({
      code: 'SUBSCRIPTION_FEATURE_UNAVAILABLE',
      message: feature,
      statusCode: 403,
      details: { entitlement: feature },
    })
  })

  beforeAll(async () => {
    app = await Test.createTestingModule({
      providers: [
        CreateWorkItemUseCase,
        CreateDocumentUseCase,
        CreateSprintUseCase,
        CreateCommentUseCase,
        CreateNotificationUseCase,
        { provide: SUBSCRIPTION_ENTITLEMENTS, useValue: { requireFeature } },
        {
          provide: TRANSACTION_MANAGER,
          useValue: {
            executeTransaction: (work: (session: object) => Promise<unknown>) =>
              work({}),
          },
        },
        {
          provide: WORKSPACE_REPOSITORY,
          useValue: { findById: () => ({ status: WorkspaceStatus.ACTIVE }) },
        },
        {
          provide: TEAM_REPOSITORY,
          useValue: {
            findByWorkspaceIdAndKey: () => ({ isActive: true }),
            findByWorkspaceIdAndId: () => ({ isActive: true }),
          },
        },
        { provide: TEAM_ACCESS_SERVICE, useValue: { assertLead: jest.fn() } },
        {
          provide: COMMENT_ACCESS_SERVICE,
          useValue: { assertCanComment: jest.fn() },
        },
      ],
    })
      .useMocker(() => ({
        save: persist,
        create: persist,
        publishChanged: jest.fn(),
      }))
      .compile()
  })
  afterAll(() => app.close())
  beforeEach(() => {
    persist.mockClear()
    requireFeature.mockClear()
  })

  it.each([
    [
      'workItems',
      () =>
        app
          .get(CreateWorkItemUseCase)
          .execute({ ...context, teamId, title: 'Story' }),
    ],
    [
      'documents',
      () => app.get(CreateDocumentUseCase).execute({ ...context, content }),
    ],
    [
      'sprints',
      () =>
        app.get(CreateSprintUseCase).execute({
          ...context,
          teamKey: 'ORB',
          name: 'Sprint',
          goal: null,
          description: null,
          startDate: '2026-01-01',
          endDate: '2026-01-08',
        }),
    ],
    [
      'comments',
      () =>
        app.get(CreateCommentUseCase).execute({
          ...context,
          targetType: CommentTargetType.PROJECT,
          targetId: UuidUtil.generate(),
          content,
        }),
    ],
    [
      'notifications',
      () =>
        app
          .get(CreateNotificationUseCase)
          .execute({ ...notification, workspaceId }),
    ],
  ] as const)(
    'rejects disabled %s before persistence',
    async (feature, create) => {
      await expect(create()).rejects.toMatchObject({
        code: 'SUBSCRIPTION_FEATURE_UNAVAILABLE',
        details: { entitlement: feature },
      })
      expect(persist).not.toHaveBeenCalled()
    }
  )

  it('delivers personal welcome notifications without a workspace plan', async () => {
    await expect(
      app.get(CreateNotificationUseCase).execute(notification)
    ).resolves.toBe(true)
    expect(requireFeature).not.toHaveBeenCalled()
    expect(persist).toHaveBeenCalledTimes(1)
  })
})
