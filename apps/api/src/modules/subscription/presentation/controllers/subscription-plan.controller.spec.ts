import { type INestApplication, ValidationPipe } from '@nestjs/common'
import { HttpAdapterHost, Reflector } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import type { Server } from 'node:http'
import cookieParser from 'cookie-parser'
import request from 'supertest'
import { SESSION_MANAGER } from '@/modules/authentication/application'
import { AUTH_SERVICE } from '@/modules/authentication/application/services/auth.service.interface'
import { AccessTokenGuard } from '@/modules/authentication/presentation/guards/access-token.guard'
import { RefreshTokenGuard } from '@/modules/authentication/presentation/guards/refresh-token.guard'
import { USER_ROLE_REPOSITORY } from '@/modules/authorization/application/repositories/user-role.repository'
import { TOKEN_GENERATOR } from '@/shared/application/ports/token-generator.interface'
import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter'
import { ResponseInterceptor } from '@/shared/presentation/intercepters/response.intercepter'
import {
  MANAGE_SUBSCRIPTION_PLANS,
  ManageSubscriptionPlans,
} from '../../application/manage-subscription-plans'
import { createSeedPlans } from '../../application/plan-seeder'
import { SUBSCRIPTION_PLAN_REPOSITORY } from '../../application/repositories/subscription-plan.repository'
import { PlatformAdminGuard } from '../guards/platform-admin.guard'
import { SubscriptionPlanController } from './subscription-plan.controller'

describe('platform-admin subscription plan HTTP routes', () => {
  const path = '/api/v1/platform-admin/subscription-plans'
  const actorId = '01934567-8901-7000-8000-000000000001'
  const cookie = 'refresh_token=test-session'
  const [, starter] = createSeedPlans()
  const plans = {
    list: jest.fn().mockResolvedValue([starter]),
    findById: jest.fn().mockResolvedValue(starter),
    insert: jest.fn(),
    update: jest.fn(),
  }
  const admin = {
    roleDetails: {
      name: 'platform_admin',
      scope: 'system',
      status: 'active',
      isPredefined: true,
    },
  }
  const roles = { findRoleDetailsByUserId: jest.fn().mockResolvedValue(admin) }
  let app: INestApplication
  let http: ReturnType<typeof request>

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SubscriptionPlanController],
      providers: [
        AccessTokenGuard,
        RefreshTokenGuard,
        PlatformAdminGuard,
        { provide: AUTH_SERVICE, useValue: {} },
        {
          provide: TOKEN_GENERATOR,
          useValue: {
            verifyRefreshToken: () => ({
              sub: actorId,
              sid: 'session',
              jti: 'token',
            }),
          },
        },
        {
          provide: SESSION_MANAGER,
          useValue: {
            getSession: () => ({
              userId: actorId,
              sid: 'session',
              jti: 'token',
            }),
          },
        },
        { provide: USER_ROLE_REPOSITORY, useValue: roles },
        {
          provide: MANAGE_SUBSCRIPTION_PLANS,
          useClass: ManageSubscriptionPlans,
        },
        { provide: SUBSCRIPTION_PLAN_REPOSITORY, useValue: plans },
      ],
    }).compile()
    app = module.createNestApplication({ logger: false })
    app.setGlobalPrefix('api/v1')
    app.use(cookieParser())
    app.useGlobalGuards(app.get(AccessTokenGuard))
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      })
    )
    app.useGlobalFilters(new GlobalExceptionFilter(app.get(HttpAdapterHost)))
    app.useGlobalInterceptors(new ResponseInterceptor(app.get(Reflector)))
    await app.init()
    http = request(app.getHttpServer() as Server)
  })
  afterAll(() => app?.close())

  it('requires authentication and an active platform administrator assignment', async () => {
    await http.get(path).expect(401)
    roles.findRoleDetailsByUserId.mockResolvedValueOnce(null)
    await http
      .patch(`${path}/${starter.id}`)
      .set('Cookie', cookie)
      .send({ available: false })
      .expect(403)
    expect(plans.update).not.toHaveBeenCalled()
  })

  it('lists, reads, creates and edits plans using the authenticated actor for audit', async () => {
    const expected = { id: starter.id, code: 'starter', monthlyPrice: 49900 }
    const listed = await http.get(path).set('Cookie', cookie).expect(200)
    expect(listed.body).toMatchObject({ success: true, data: [expected] })
    const read = await http
      .get(`${path}/${starter.id}`)
      .set('Cookie', cookie)
      .expect(200)
    expect(read.body).toMatchObject({ success: true, data: expected })

    const created = await http
      .post(path)
      .set('Cookie', cookie)
      .send({
        code: 'custom',
        name: 'Custom',
        description: '',
        available: true,
        displayOrder: 4,
        monthlyPrice: 50000,
        annualPrice: 500000,
        trialDays: 0,
        limits: starter.terms.entitlements.limits,
        features: starter.terms.entitlements.features,
      })
      .expect(201)
    expect(created.body).toMatchObject({
      success: true,
      data: { code: 'custom', monthlyPrice: 50000 },
    })
    expect(plans.insert).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'custom' }),
      actorId
    )

    const edited = await http
      .patch(`${path}/${starter.id}`)
      .set('Cookie', cookie)
      .send({
        available: false,
        limits: { projects: 0, comments: null },
        features: { comments: false },
      })
      .expect(200)
    expect(edited.body).toMatchObject({
      success: true,
      data: {
        ...expected,
        available: false,
        limits: { projects: 0, comments: null },
        features: { comments: false },
      },
    })
    expect(plans.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: starter.id }),
      actorId
    )
  })

  it('rejects malformed IDs and unknown or unsupported plan fields', async () => {
    await http.get(`${path}/invalid`).set('Cookie', cookie).expect(400)
    await http
      .patch(`${path}/${starter.id}`)
      .set('Cookie', cookie)
      .send({ updatedBy: actorId })
      .expect(400)
    const response = await http
      .patch(`${path}/${starter.id}`)
      .set('Cookie', cookie)
      .send({ limits: { documents: 1 } })
      .expect(400)
    expect(response.body).toMatchObject({
      success: false,
      error: { code: 'BAD_REQUEST' },
    })
  })
})
