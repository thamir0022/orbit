'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'
import { sprintKeys } from '@/entities/sprint'
import type { JSONContent } from '@/shared/lib/tiptap'
export interface SprintUpdate {
  name: string
  goal: JSONContent | null
  description: JSONContent | null
  startDate?: string
  endDate?: string
}
/** Keeps team lists, details and summaries consistent after mutations. */
export function useSprintMutations(
  workspaceId: string,
  teamId: string,
  sprintId: string
) {
  const client = useQueryClient()
  const path = API_ROUTES.SPRINTS.BY_ID(sprintId)
  const invalidate = () =>
    client.invalidateQueries({ queryKey: sprintKeys.team(workspaceId, teamId) })
  const update = useMutation({
    mutationFn: (input: SprintUpdate) =>
      httpClient.put(path, { teamId, ...input }),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: () =>
      httpClient.delete(path, undefined, { params: { teamId } }),
    // The detail page is still mounted until the delete dialog redirects.
    // Mark team data stale so the list refreshes without reloading the deleted sprint.
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: sprintKeys.team(workspaceId, teamId),
        refetchType: 'none',
      }),
  })
  return { update, remove }
}
