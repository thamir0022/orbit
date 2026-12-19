import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

import type { GetStoriesParams, GetStoriesResponse } from '../model/story.types'

type GetStoriesApiParams = GetStoriesParams & {
  readonly signal?: AbortSignal
}

function serializeArrayParam(values?: readonly string[]): string | undefined {
  return values?.length ? values.join(',') : undefined
}

/** Fetches one filtered page of stories for the selected team or project. */
export async function getStories({
  scope,
  scopeKey,
  page,
  limit,
  search,
  backlogOnly,
  sprintId,
  statuses,
  priorities,
  sortField,
  sortOrder,
  signal,
}: GetStoriesApiParams): Promise<GetStoriesResponse> {
  const { data } = await httpClient.get<GetStoriesResponse>(
    scope === 'team'
      ? API_ROUTES.TEAMS.STORIES(scopeKey)
      : API_ROUTES.PROJECTS.BY_KEY(scopeKey) + '/stories',
    {
      params: {
        page,
        limit,
        search,
        backlogOnly,
        sprintId,
        statuses: serializeArrayParam(statuses),
        priorities: serializeArrayParam(priorities),
        sortField,
        sortOrder,
      },
      signal,
    }
  )

  return data
}
