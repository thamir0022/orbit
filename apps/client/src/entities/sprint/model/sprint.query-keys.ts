import type { SprintListParams } from './sprint.types'

/** Isolates sprint caches by workspace and owning team. */
export const sprintKeys = {
  team: (workspaceId: string, teamId: string) =>
    ['sprints', workspaceId, teamId] as const,
  list: (workspaceId: string, params: SprintListParams) =>
    [...sprintKeys.team(workspaceId, params.teamId), 'list', params] as const,
  summary: (workspaceId: string, teamId: string, sprintId: string) =>
    [...sprintKeys.team(workspaceId, teamId), 'summary', sprintId] as const,
  detail: (workspaceId: string, teamId: string, reference: string | number) =>
    [...sprintKeys.team(workspaceId, teamId), 'detail', reference] as const,
  stories: (
    workspaceId: string,
    teamId: string,
    sprintId: string,
    page: number
  ) =>
    [
      ...sprintKeys.team(workspaceId, teamId),
      'stories',
      sprintId,
      page,
    ] as const,
}
