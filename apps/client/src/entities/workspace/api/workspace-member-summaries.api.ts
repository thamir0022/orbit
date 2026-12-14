import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

/** Public identity returned by the lightweight workspace member endpoint. */
export interface WorkspaceMemberSummary {
  readonly id: string
  readonly firstName: string
  readonly lastName: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

/** Loads every matching page of public identities from the active workspace. */
async function loadWorkspaceMemberSummaries(
  status?: 'active',
  signal?: AbortSignal
) {
  const members: WorkspaceMemberSummary[] = []
  let page = 1
  let totalPages = 1
  do {
    const params = { page, limit: 100, status }
    const { data } = await httpClient.get<{
      workspaceMembers: WorkspaceMemberSummary[]
      meta: { totalPages: number }
    }>(API_ROUTES.WORKSPACES.MEMBERS.SUMMARIES, { params, signal })
    members.push(...data.workspaceMembers)
    totalPages = data.meta.totalPages
    page += 1
  } while (page <= totalPages)
  return members
}

/** Returns the complete directory used by team and project pickers. */
export function getWorkspaceMemberSummaries() {
  return loadWorkspaceMemberSummaries()
}

/** Returns active workspace members eligible to receive a story assignment. */
export function getActiveWorkspaceMemberSummaries(signal: AbortSignal) {
  return loadWorkspaceMemberSummaries('active', signal)
}
