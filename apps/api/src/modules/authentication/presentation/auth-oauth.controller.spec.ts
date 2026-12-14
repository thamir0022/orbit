import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import cookieParser from 'cookie-parser'
import type { Server } from 'node:http'
import request from 'supertest'
import { AUTHENTICATE_WITH_OAUTH } from '../application/usecases/authenticate-with-oauth.interface'
import { TOKEN_CONFIG } from '../infrastructure/interfaces/token.config.interface'
import { AuthController } from './auth.controller'

describe('OAuth invitation handoff', () => {
  const start = '/api/v1/auth/oauth/google'
  const callback = `${start}/callback`
  const token = 'ab'.repeat(32)
  const client = 'https://orbit.example'
  const provider = 'https://provider.example/authorize'
  const execute = jest.fn()
  let app: INestApplication
  let http: ReturnType<typeof request>

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AUTHENTICATE_WITH_OAUTH,
          useValue: { getRedirectUrl: () => provider, execute },
        },
        {
          provide: TOKEN_CONFIG,
          useValue: {
            isProduction: true,
            frontEndUrl: client,
            oAuthSuccessRedirectUrl: `${client}/workspaces`,
          },
        },
      ],
    })
      .useMocker(() => ({}))
      .compile()
    app = module.createNestApplication({ logger: false })
    app.setGlobalPrefix('api/v1')
    app.use(cookieParser())
    await app.init()
    http = request(app.getHttpServer() as Server)
  })
  afterAll(() => app?.close())
  beforeEach(() => execute.mockReset())

  async function beginInvite() {
    const response = await http.get(start).query({ invite: token }).expect(302)
    const url = new URL(response.headers.location)
    expect(url.origin).toBe(new URL(provider).origin)
    expect(url.href).not.toContain(token)
    expect(response.headers['referrer-policy']).toBe('no-referrer')
    const state = url.searchParams.get('state')
    expect(state).toBeTruthy()
    const [cookie] = response.get('Set-Cookie') ?? []
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/Secure/)
    expect(cookie).toMatch(/SameSite=Lax/)
    return { state, cookie: cookie.split(';')[0] }
  }

  it.each([false, true])(
    'returns to the invitation for isNewUser=%s',
    async (isNewUser) => {
      const { state, cookie } = await beginInvite()
      execute.mockResolvedValue({
        isNewUser,
        refreshToken: 'session',
        expiresIn: new Date(),
      })
      const response = await http
        .get(callback)
        .set('Cookie', cookie)
        .query({ code: 'code', state })
        .expect(302)
      expect(response.headers.location).toBe(`${client}/invite/${token}`)
      const cookies = response.get('Set-Cookie') ?? []
      expect(cookies).toEqual(
        expect.arrayContaining([
          expect.stringContaining('refresh_token=session'),
          expect.stringContaining(`${cookie.split('=')[0]}=;`),
        ])
      )
    }
  )

  it('clears the pending invite on cancellation and skips code exchange', async () => {
    const { state, cookie } = await beginInvite()
    const response = await http
      .get(callback)
      .set('Cookie', cookie)
      .query({ state, error: 'access_denied' })
      .expect(302)
    expect(response.headers.location).toBe(
      `${client}/oauth?success=false&error=access_denied&provider=google`
    )
    expect(response.get('Set-Cookie')).toEqual([
      expect.stringContaining(`${cookie.split('=')[0]}=;`),
    ])
    expect(execute).not.toHaveBeenCalled()
  })

  it('rejects an invite callback without its matching browser cookie', async () => {
    const { state } = await beginInvite()
    const response = await http
      .get(callback)
      .query({ code: 'code', state })
      .expect(302)
    expect(response.headers.location).toContain(`${client}/oauth?success=false`)
    expect(execute).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'keeps the ordinary OAuth destination for isNewUser=%s',
    async (isNewUser) => {
      const { cookie } = await beginInvite()
      const startResponse = await http
        .get(start)
        .set('Cookie', cookie)
        .query({ invite: '//elsewhere.test' })
        .expect(302)
      expect(startResponse.headers.location).toBe(provider)
      expect(startResponse.get('Set-Cookie')).toEqual([
        expect.stringContaining(`${cookie.split('=')[0]}=;`),
      ])
      execute.mockResolvedValue({
        isNewUser,
        refreshToken: 'session',
        expiresIn: new Date(),
      })
      const response = await http
        .get(callback)
        .query({ code: 'code' })
        .expect(302)
      expect(response.headers.location).toBe(
        `${client}/workspaces${isNewUser ? '/new?isNewUser=true' : ''}`
      )
    }
  )
})
