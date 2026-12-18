import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

export type OverviewDays = 7 | 30 | 90

/** Team and project summaries used by the workspace overview. */
export interface WorkspaceOverviewReadModel {
  counts: {
    members: number
    teams: number
    projects: number
    openStories: number
  }
  statusCounts: Record<'backlog' | 'todo' | 'in_progress' | 'in_review', number>
  activity: { date: string; created: number; completed: number }[]
  overdueStories: {
    count: number
    first: { teamKey: string; key: string } | null
  }
  lateSprints: { count: number; first: { teamKey: string } | null }
  projects: {
    key: string
    name: string
    status: string
    openStories: number
    overdueStories: number
  }[]
  teams: { key: string; name: string; openStories: number }[]
  setup: {
    hasTeammate: boolean
    firstTeamKey: string | null
    hasProject: boolean
    hasStory: boolean
  }
}

type Capacity = Record<
  'members' | 'teams' | 'projects' | 'storageBytes',
  number
>

/** Overview response scoped to the signed-in member and their workspace. */
export interface WorkspaceOverview extends WorkspaceOverviewReadModel {
  workspaceId: string
  planName: string
  usage: Capacity | null
  limits: Record<keyof Capacity, number | null> | null
}

/** Loads the overview and prevents stale workspace credentials from populating another workspace's cache. */
export async function getWorkspaceOverview(
  workspaceId: string,
  days: OverviewDays,
  signal: AbortSignal
) {
  const { data } = await httpClient.get<WorkspaceOverview>(
    API_ROUTES.WORKSPACES.OVERVIEW,
    { params: { days }, signal }
  )
  if (data.workspaceId !== workspaceId)
    throw new Error('Switch to this workspace to view its overview.')
  return data
}
