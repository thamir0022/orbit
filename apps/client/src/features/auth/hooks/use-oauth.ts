import { getInvitationToken } from '@/entities/invite/model/invitation-token'

export const loginWithProvider = (provider: 'google' | 'github') => {
  const url = new URL(
    `${process.env.NEXT_PUBLIC_BASE_URL}/auth/oauth/${provider}`,
    window.location.origin
  )
  const invite = getInvitationToken(
    new URLSearchParams(window.location.search).get('invite')
  )
  if (invite) url.searchParams.set('invite', invite)

  // OAuth requires a full browser navigation to the authentication server.
  window.location.assign(url)
}
