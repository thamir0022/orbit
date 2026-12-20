'use client'

import { useQuery } from '@tanstack/react-query'
import { getSprint, getSprintStories } from '../api/get-sprints.api'
import { sprintKeys } from '../model/sprint.query-keys'

export function useSprintQuery(
  workspaceId: string,
  teamId: string,
  reference: number | string
) {
  return useQuery({
    queryKey: sprintKeys.detail(workspaceId, teamId, reference),
    enabled: Boolean(workspaceId && teamId),
    queryFn: ({ signal }) => getSprint(teamId, reference, signal),
  })
}

export function useSprintStoriesQuery(
  workspaceId: string,
  teamId: string,
  sprintId: string,
  page: number
) {
  return useQuery({
    queryKey: sprintKeys.stories(workspaceId, teamId, sprintId, page),
    queryFn: ({ signal }) => getSprintStories(teamId, sprintId, page, signal),
  })
}
