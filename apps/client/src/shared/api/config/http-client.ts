import { createHttpClient } from '@orbit/http-client'
import { useUserStore } from '@/entities/user/model/user.store'
import { API_ROUTES } from '../routes/api.routes'

export const httpClient = createHttpClient({
  baseURL: process.env.NEXT_PUBLIC_BASE_URL!,
  onUnauthorized: renewWorkspaceSession,
})

let renewal: Promise<void> | undefined

function endWorkspaceSession(destination: '/sign-in' | '/workspaces') {
  useUserStore.getState().clearUser()
  if (window.location.pathname !== destination)
    window.location.assign(destination)
}

/** Concurrent 401s share one workspace-token exchange before replaying their requests. */
async function renewWorkspaceSession(url: string): Promise<boolean> {
  if (typeof window === 'undefined') return false

  if (url === API_ROUTES.AUTH.EXCHANGE) {
    endWorkspaceSession('/sign-in')
    return false
  }

  const [slug] = window.location.pathname.split('/').filter(Boolean)
  if (!slug || slug === 'workspaces' || slug === 'sign-in') return false

  renewal ??= httpClient
    .post(API_ROUTES.AUTH.EXCHANGE, { slug }, { skipAuthHandling: true })
    .then(() => undefined)
    .catch((error: unknown) => {
      endWorkspaceSession('/workspaces')
      throw error
    })
    .finally(() => {
      renewal = undefined
    })

  await renewal
  return true
}
