import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'
import type { WorkItemType } from '@/entities/work-item'

interface ItemSnapshot {
  key: string
  title: string
  type: WorkItemType
  deleted: boolean
}

interface Assignment {
  id: string
  workItemId: string
  state:
    | 'assigned'
    | 'removed'
    | 'completed'
    | 'rolled_over'
    | 'cancelled'
    | 'deleted'
  current: boolean
  assignedSnapshot: ItemSnapshot
  closedSnapshot: ItemSnapshot | null
}

interface SprintScopePage {
  assignments: Assignment[]
  page: number
  hasNextPage: boolean
}

/** Reads assignment episodes, including work removed or moved to another sprint. */
export async function getSprintScope(
  teamId: string,
  sprintId: string,
  page: number,
  signal: AbortSignal
) {
  const { data } = await httpClient.get<SprintScopePage>(
    API_ROUTES.SPRINTS.BY_ID(sprintId) + '/work-items',
    { params: { teamId, page, limit: 20 }, signal }
  )
  return data
}

/** Adds or removes the current assignment while preserving its history on the server. */
export async function changeSprintScope(
  teamId: string,
  sprintId: string,
  workItemId: string,
  action: 'assign' | 'remove'
) {
  const path =
    API_ROUTES.SPRINTS.BY_ID(sprintId) +
    '/work-items/' +
    encodeURIComponent(workItemId)
  if (action === 'assign') await httpClient.put(path, { teamId })
  else await httpClient.delete(path, undefined, { params: { teamId } })
}
