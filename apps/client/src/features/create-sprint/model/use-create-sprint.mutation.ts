'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { sprintKeys } from '@/entities/sprint'
import { createSprint } from '../api/create-sprint.api'

/** Refreshes every list for this team after creating a sprint. */
export function useCreateSprintMutation(workspaceId: string, teamId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createSprint,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: sprintKeys.team(workspaceId, teamId),
      }),
  })
}
