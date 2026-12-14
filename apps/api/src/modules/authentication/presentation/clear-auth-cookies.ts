import type { Response } from 'express'

/** Removes both session cookies using the same attributes used when signing in. */
export function clearAuthCookies(response: Response, secure: boolean) {
  const options = { httpOnly: true, secure, sameSite: 'lax' as const }
  response.clearCookie('refresh_token', options)
  response.clearCookie('access_token', options)
}
