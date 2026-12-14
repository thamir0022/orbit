import { ValidationPipe } from '@nestjs/common'
import type { Response } from 'express'
import {
  AdminProfileDto,
  AdminUserAccountsController,
} from '../presentation/admin-user-accounts.controller'
import { GUARDS_METADATA } from '@nestjs/common/constants'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import { AdminUserAccounts } from './admin-user-accounts'

describe('admin directory account management', () => {
  const target = '01234567-89ab-4def-8123-456789abcdef'
  const writer = { updateProfile: jest.fn() }
  const reader = { userDetails: jest.fn() }
  const auth = {
    getAllUserSession: jest.fn(),
    getSessionByPublicId: jest.fn(),
    revokeSession: jest.fn(),
    revokeAllUserSessions: jest.fn(),
  }
  const accounts = new AdminUserAccounts(writer, reader, auth)
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  })
  const metadata = { type: 'body', metatype: AdminProfileDto } as const

  beforeEach(() => {
    jest.resetAllMocks()
    writer.updateProfile.mockResolvedValue(true)
    reader.userDetails.mockResolvedValue({ id: target })
  })

  it('requires the platform administrator role', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AdminUserAccountsController)
    ).toContain(PlatformAdminGuard)
  })
  it.each([
    { email: 'new@example.test' },
    { id: 'other' },
    { displayName: null },
    { firstName: '  ' },
    { status: 'deleted' },
  ])('rejects unsupported edits %j', async (input) => {
    await expect(pipe.transform(input, metadata)).rejects.toThrow()
  })
  it('trims edited names and keeps unrelated sessions active', async () => {
    const changes = (await pipe.transform(
      { displayName: '  Updated Name  ' },
      metadata
    )) as AdminProfileDto
    await accounts.update('admin', target, changes)
    expect(writer.updateProfile).toHaveBeenCalledWith(
      target,
      expect.objectContaining({ displayName: 'Updated Name' })
    )
    expect(auth.revokeAllUserSessions).not.toHaveBeenCalled()
  })
  it('blocks empty edits and self-suspension before writing', async () => {
    await expect(accounts.update('admin', target, {})).rejects.toThrow()
    await expect(
      accounts.update(target.toUpperCase(), target, { status: 'suspended' })
    ).rejects.toThrow()
    expect(writer.updateProfile).not.toHaveBeenCalled()
  })
  it('revokes the selected account’s sessions on suspension', async () => {
    await accounts.update('admin', target, { status: 'suspended' })
    expect(auth.revokeAllUserSessions).toHaveBeenCalledWith(
      expect.objectContaining({ value: target })
    )
  })
  it('excludes expired devices and exposes only public session fields', async () => {
    const session = {
      id: 'device',
      sid: 'private',
      jti: 'private',
      userId: target,
      userAgent: {
        device: { type: 'mobile' },
        browser: { name: 'Chrome' },
        os: { name: 'Android' },
      },
      lastActiveAt: new Date(),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    }
    auth.getAllUserSession.mockResolvedValue([
      session,
      { ...session, expiresAt: new Date(0) },
    ])
    const sessions = await accounts.sessions(target, 'private')
    expect(sessions).toHaveLength(1)
    expect(sessions[0]).toMatchObject({
      id: 'device',
      isCurrent: true,
      device: { type: 'mobile', browser: 'Chrome' },
    })
    expect(sessions[0]).not.toHaveProperty('sid')
    expect(sessions[0]).not.toHaveProperty('jti')
    expect(auth.getAllUserSession).toHaveBeenCalledWith(target)
  })

  const actor = { userId: 'admin', sessionId: 'admin-device-secret' }
  it.each([true, false])(
    'reports whether a single revocation ends this browser (%s)',
    async (current) => {
      const sid = current ? actor.sessionId : 'other-device-secret'
      auth.getSessionByPublicId.mockResolvedValue({
        userId: target,
        sid,
        expiresAt: new Date(Date.now() + 60000),
      })
      const result = await accounts.revokeSessions(
        target,
        { ...actor, userId: target },
        'public-device'
      )
      expect(auth.getSessionByPublicId).toHaveBeenCalledWith({
        userId: target,
        publicId: 'public-device',
      })
      expect(auth.revokeSession).toHaveBeenCalledWith(sid)
      expect(auth.revokeAllUserSessions).not.toHaveBeenCalled()
      expect(result).toEqual({ currentSessionRevoked: current })
    }
  )
  it.each([
    undefined,
    {
      userId: 'another-user',
      sid: 'other-device',
      expiresAt: new Date(Date.now() + 60000),
    },
    { userId: target, sid: 'expired-device', expiresAt: new Date(0) },
  ])(
    'refuses an unavailable device without revoking a session',
    async (lookup) => {
      auth.getSessionByPublicId.mockResolvedValue(lookup)
      await expect(
        accounts.revokeSessions(target, actor, 'public-device')
      ).rejects.toMatchObject({ status: 404 })
      expect(auth.revokeSession).not.toHaveBeenCalled()
      expect(auth.revokeAllUserSessions).not.toHaveBeenCalled()
    }
  )
  it.each([target, 'admin'])(
    'revokes all devices only for the selected account (actor %s)',
    async (userId) => {
      await expect(
        accounts.revokeSessions(target, { ...actor, userId })
      ).resolves.toEqual({ currentSessionRevoked: userId === target })
      expect(auth.revokeAllUserSessions).toHaveBeenCalledWith(
        expect.objectContaining({ value: target })
      )
      expect(auth.revokeSession).not.toHaveBeenCalled()
    }
  )
  it('rejects revocation for a missing account', async () => {
    reader.userDetails.mockResolvedValue(null)
    await expect(accounts.revokeSessions(target, actor)).rejects.toMatchObject({
      httpStatusCode: 404,
    })
    expect(auth.revokeAllUserSessions).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    'expires admin cookies only when revoking this browser (%s)',
    async (current) => {
      const controller = new AdminUserAccountsController(accounts, {
        isProduction: true,
      })
      const clearCookie = jest.fn()
      const response = { clearCookie } as unknown as Response
      const userId = current ? target : 'other-admin'
      const result = await controller.revokeSessions(
        target,
        { userId, sessionId: 'sid', type: 'access', tokenId: 'token' },
        response
      )
      expect(result).toEqual({ currentSessionRevoked: current })
      if (current) {
        const options = { httpOnly: true, secure: true, sameSite: 'lax' }
        expect(clearCookie.mock.calls).toEqual([
          ['refresh_token', options],
          ['access_token', options],
        ])
      } else {
        expect(clearCookie).not.toHaveBeenCalled()
      }
    }
  )
})
