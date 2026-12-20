'use client'

import { useQuery } from '@tanstack/react-query'
import { getSprints, getSprintSummary } from '../api/get-sprints.api'
import { sprintKeys } from '../model/sprint.query-keys'
import type { SprintListParams } from '../model/sprint.types'

/** Requires resolved workspace and team IDs before fetching team sprints. */
export function useSprintsQuery(workspaceId: string, params: SprintListParams) {
  return useQuery({
    queryKey: sprintKeys.list(workspaceId, params),
    queryFn: ({ signal }) => getSprints(params, signal),
    enabled: Boolean(workspaceId && params.teamId),
    placeholderData: (previous, query) =>
      query?.queryKey[1] === workspaceId && query.queryKey[2] === params.teamId
        ? previous
        : undefined,
    staleTime: 30_000,
    refetchInterval: params.status === 'active' ? 60_000 : false,
  })
}

/** Refreshes active progress while the sprint overview is visible. */
export function useSprintSummaryQuery(
  workspaceId: string,
  teamId: string,
  sprintId: string,
  active: boolean
) {
  return useQuery({
    queryKey: sprintKeys.summary(workspaceId, teamId, sprintId),
    queryFn: ({ signal }) => getSprintSummary(teamId, sprintId, signal),
    enabled: Boolean(workspaceId && teamId && sprintId),
    staleTime: 30_000,
    refetchInterval: active ? 60_000 : false,
  })
}
