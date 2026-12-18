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

export const WORKSPACE_OVERVIEW_REPOSITORY = Symbol(
  'WorkspaceOverviewRepository'
)

/** Aggregates workspace-wide reads and checks team membership for sprint details. */
export interface IWorkspaceOverviewRepository {
  read(
    workspaceId: string,
    actorId: string,
    days: number,
    now: Date
  ): Promise<WorkspaceOverviewReadModel>
}
