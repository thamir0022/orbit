import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'
import type {
  Sprint,
  SprintStories,
  SprintList,
  SprintListParams,
  SprintSummary,
} from '../model/sprint.types'

export async function getSprint(
  teamId: string,
  reference: number | string,
  signal?: AbortSignal
) {
  const path =
    typeof reference === 'number'
      ? API_ROUTES.SPRINTS.BY_NUMBER(reference)
      : API_ROUTES.SPRINTS.BY_ID(reference)
  const { data } = await httpClient.get<{ sprint: Sprint }>(path, {
    params: { teamId },
    signal,
  })
  return data.sprint
}

export async function getSprintStories(
  teamId: string,
  sprintId: string,
  page: number,
  signal?: AbortSignal
) {
  const { data } = await httpClient.get<SprintStories>(
    API_ROUTES.SPRINTS.STORIES(sprintId),
    {
      params: { teamId, page, limit: 30 },
      signal,
    }
  )
  return data
}

/** Retrieves a server-filtered page through the authenticated client. */
export async function getSprints(
  params: SprintListParams,
  signal?: AbortSignal
): Promise<SprintList> {
  const { data } = await httpClient.get<SprintList>(API_ROUTES.SPRINTS.BASE, {
    params: { ...params },
    signal,
  })
  return data
}

/** Reads live progress or the immutable outcome of a closed sprint. */
export async function getSprintSummary(
  teamId: string,
  sprintId: string,
  signal?: AbortSignal
): Promise<SprintSummary> {
  const { data } = await httpClient.get<SprintSummary>(
    API_ROUTES.SPRINTS.SUMMARY(sprintId),
    { params: { teamId }, signal }
  )
  return data
}
