import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getWorkspaceMembers } from '../api/workspace-member.api'
import { workspaceMemberKeys } from './query-keys'

export function useMemberSearch(workspaceId: string) {
  const cache = useQueryClient()
  return useCallback(
    async (search: string) => {
      if (!workspaceId) return []
      const params = { page: 1, limit: 20, status: 'active' as const, search }
      const page = await cache.fetchQuery({
        queryKey: workspaceMemberKeys.list(workspaceId, params),
        queryFn: () => getWorkspaceMembers(params),
        staleTime: 30_000,
      })
      return page.workspaceMembers
    },
    [cache, workspaceId]
  )
}
