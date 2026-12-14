'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toApiError } from '@orbit/http-client'
import { inviteApi, type InvitationPreview } from '@/entities/invite'
import { InvitationCard } from '@/features/invitation'

/** Connects an explicit invitation decision to the session or registration that owns it. */
export default function InvitationPage({
  invitation,
  token,
  signedIn,
}: {
  invitation: InvitationPreview
  token: string
  signedIn: boolean
}) {
  const router = useRouter()
  const client = useQueryClient()
  const authPage = invitation.action === 'SIGN_IN' ? '/sign-in' : '/sign-up'
  const authUrl = `${authPage}?invite=${token}`
  const decision = useMutation({
    meta: { handlesError: true },
    mutationFn: async (action: 'accept' | 'decline') => {
      if (action === 'decline') {
        await inviteApi.declineInvitation(token)
        return null
      }
      const { data } = await inviteApi.acceptInvitation(token)
      return data.workspaceSlug
    },
    onSuccess: (slug) => {
      if (slug) {
        void client.invalidateQueries({ queryKey: ['workspaces'] })
        router.replace(`/${encodeURIComponent(slug)}/overview`)
      } else {
        router.refresh()
      }
    },
  })
  const error = decision.error && toApiError(decision.error)

  return (
    <InvitationCard
      invitation={invitation}
      pending={decision.isPending || decision.isSuccess}
      continueLabel={signedIn ? 'Join workspace' : 'Continue'}
      onContinue={() =>
        signedIn ? decision.mutate('accept') : router.push(authUrl)
      }
      onDecline={() => decision.mutate('decline')}
    >
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.code === 'INVITATION_EMAIL_MISMATCH'
            ? 'This invitation is for another email address. Continue with the invited account.'
            : error.message}
        </p>
      )}
      {signedIn && !decision.isPending && (
        <Link className="link text-sm" href={authUrl}>
          Use the invited account
        </Link>
      )}
    </InvitationCard>
  )
}
