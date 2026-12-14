import { randomBytes } from 'node:crypto'
import type { Response } from 'express'

const cookiePrefix = 'oauth_invite_'
const statePattern = /^[a-f0-9]{32}$/

function cookieOptions(secure: boolean) {
  return {
    path: '/api/v1/auth',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
  }
}

function isInvitation(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length === 64 &&
    /^[a-f0-9]+$/i.test(value)
  )
}

export function clearPendingOAuthInvitations(res: Response, secure: boolean) {
  const cookies = res.req.cookies as Record<string, unknown> | undefined
  for (const name of Object.keys(cookies ?? {})) {
    if (
      name.startsWith(cookiePrefix) &&
      statePattern.test(name.slice(cookiePrefix.length))
    ) {
      res.clearCookie(name, cookieOptions(secure))
    }
  }
}

export function invitationAuthorizationUrl(
  authorizationUrl: string,
  invite: unknown,
  res: Response,
  secure: boolean
): string {
  if (!isInvitation(invite)) {
    clearPendingOAuthInvitations(res, secure)
    return authorizationUrl
  }

  const state = randomBytes(16).toString('hex')
  const url = new URL(authorizationUrl)
  url.searchParams.set('state', state)
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cache-Control', 'no-store')
  res.cookie(cookiePrefix + state, invite, {
    ...cookieOptions(secure),
    maxAge: 10 * 60 * 1000,
  })
  return url.toString()
}

export function consumeOAuthInvitation(
  state: unknown,
  res: Response,
  secure: boolean
): string | null {
  if (typeof state !== 'string' || !statePattern.test(state)) return null

  const name = cookiePrefix + state
  const cookies = res.req.cookies as Record<string, unknown> | undefined
  const invite = cookies?.[name]
  res.clearCookie(name, cookieOptions(secure))
  return isInvitation(invite) ? invite : null
}
