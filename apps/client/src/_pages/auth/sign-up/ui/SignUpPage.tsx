import { getInvitationToken } from '@/entities/invite/model/invitation-token'
import {
  SignUpModal,
  SignUpProvider,
  SignUpStepper,
} from '@/features/auth/sign-up'

export interface SignUpPageProps {
  searchParams: Promise<{ invite?: string | string[] }>
}

export async function SignUpPage({
  searchParams,
  modal = false,
}: SignUpPageProps & { modal?: boolean }) {
  const { invite } = await searchParams
  const invitationToken = getInvitationToken(
    typeof invite === 'string' ? invite : null
  )

  if (invite !== undefined && !invitationToken) {
    return (
      <p role="alert">
        This invitation link is invalid. Open the original invitation from your
        email.
      </p>
    )
  }

  return (
    <SignUpProvider key={invitationToken}>
      {modal ? (
        <SignUpModal invitationToken={invitationToken} />
      ) : (
        <SignUpStepper invitationToken={invitationToken} />
      )}
    </SignUpProvider>
  )
}
