import { API_ROUTES } from '@/shared/api/routes/api.routes'
import { serverFetch } from '@/shared/lib/http/server-fetch'
import InvitationPage from './invitation-page'
import { cookies } from 'next/headers'
import Link from 'next/link'
import type { InvitationPreview } from '@/entities/invite'

const Invitation = async ({ token }: { token: string }) => {
  const res = await serverFetch<InvitationPreview>(
    API_ROUTES.WORKSPACES.GET_INVITATION(encodeURIComponent(token)),
    { cache: 'no-store' }
  )

  if (!res.success)
    return (
      <main className="m-auto space-y-3 text-center">
        <h1 className="text-xl font-semibold">Workspace invitation</h1>
        <p role="status">{res.message}</p>
        <Link href="/workspaces" className="link">
          Go to workspaces
        </Link>
      </main>
    )

  return (
    <div className="size-full flex justify-center items-center">
      <InvitationPage
        invitation={res.data}
        token={token}
        signedIn={(await cookies()).has('refresh_token')}
      />
    </div>
  )
}

export default Invitation
