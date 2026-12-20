import { sprintKeys } from '@/entities/sprint'
import type { JSONContent } from '@/shared/lib/tiptap'
import { infiniteQueryOptions, type QueryClient } from '@tanstack/react-query'

import { storyQueryKeys } from '@/entities/story'
import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

export interface Sprint {
  id: string
  name: string
  status: 'planned' | 'active' | 'completed' | 'cancelled'
  goal: JSONContent | null
  startDate: string
  endDate: string
}

interface SprintPage {
  sprints: Sprint[]
  page: number
  hasNextPage: boolean
  canManage: boolean
  canEditScope: boolean
}

interface Metrics {
  items: number
  points: number
}

interface Outcome {
  scope: Metrics
  completed: Metrics
  cancelled: Metrics
  rolledOver: Metrics
}

interface SprintSummary {
  commitment: Metrics | null
  live: Outcome | null
  outcome: Outcome | null
}

const routes = API_ROUTES.SPRINTS

/** Groups sprint lists, summaries and assignments by their owning team. */
export const sprintPlanningKey = (workspaceId: string, teamId: string) =>
  [...sprintKeys.team(workspaceId, teamId), 'planning'] as const

/** Refreshes sprint progress and story views after a planning change. */
export async function invalidateSprintPlanning(
  client: QueryClient,
  workspaceId: string,
  teamId: string
) {
  await Promise.all([
    client.invalidateQueries({
      queryKey: sprintKeys.team(workspaceId, teamId),
    }),
    client.invalidateQueries({ queryKey: storyQueryKeys.all }),
  ])
}

/** Pages through team sprints, optionally restricting the list to rollover targets. */
export function teamSprintOptions(
  workspaceId: string,
  teamId: string,
  laterThan?: string
) {
  return infiniteQueryOptions({
    queryKey: [...sprintPlanningKey(workspaceId, teamId), 'list', laterThan],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await httpClient.get<SprintPage>(routes.BASE, {
        params: {
          teamId,
          page: pageParam,
          sortField: 'createdAt',
          sortOrder: 'desc',
          ...(laterThan && {
            status: 'planned',
            startDateFrom: new Date(Date.parse(laterThan) + 1).toISOString(),
          }),
        },
        signal,
      })
      return data
    },
    getNextPageParam: (page) => (page.hasNextPage ? page.page + 1 : undefined),
  })
}

/** Reads live progress for open sprints and the saved outcome for closed sprints. */
export async function getSprintSummary(
  teamId: string,
  id: string,
  signal: AbortSignal
) {
  const { data } = await httpClient.get<SprintSummary>(
    routes.BY_ID(id) + '/summary',
    { params: { teamId }, signal }
  )
  return data
}

/** Converts the planning form's plain-text goal into a sprint document. */
function goalDocument(text: string): JSONContent {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

/** Creates a planned sprint in the current team. */
export async function createSprint(input: {
  teamKey: string
  name: string
  goal: string
  startDate: string
  endDate: string
}) {
  const { data } = await httpClient.post<{ sprint: Sprint }>(routes.BASE, {
    ...input,
    goal: input.goal ? goalDocument(input.goal) : null,
  })
  return data.sprint
}

/** Supplies a missing planning goal before taking the sprint commitment. */
export async function startSprint(
  teamId: string,
  sprintId: string,
  goal?: string
) {
  const path = routes.BY_ID(sprintId)
  if (goal) await httpClient.put(path, { teamId, goal: goalDocument(goal) })
  await httpClient.post(path + '/start', { teamId })
}

/** Freezes the outcome and transfers unfinished items to the selected sprint. */
export async function completeSprint(
  teamId: string,
  sprintId: string,
  targetSprintId?: string
) {
  await httpClient.post(routes.BY_ID(sprintId) + '/complete', {
    teamId,
    targetSprintId,
  })
}
