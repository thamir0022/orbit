import { queryOptions } from '@tanstack/react-query'
import { API_ROUTES } from '@/shared/api/routes/api.routes'
import { httpClient } from '@/shared/api/config/http-client'

export const ceremonyNames = {
  review: 'Sprint review',
  retrospective: 'Sprint retrospective',
} as const

export type Ceremony = keyof typeof ceremonyNames

export interface Meeting {
  outcomeDocumentId?: string
  id: string
  sprintId: string
  ceremony: Ceremony
  state: 'open' | 'ending' | 'ended'
}

export interface Admission {
  serverUrl: string
  token: string
}

export interface TeamScope {
  workspaceId: string
  workspaceSlug: string
  teamId: string
  teamKey: string
}

const sprintPath = (teamKey: string, sprintId: string) =>
  API_ROUTES.TEAMS.BY_KEY(teamKey) +
  '/sprints/' +
  encodeURIComponent(sprintId) +
  '/meetings'
const meetingPath = (teamKey: string, id: string) =>
  API_ROUTES.TEAMS.BY_KEY(teamKey) + '/meetings/' + encodeURIComponent(id)

/** Uses the route team and workspace to isolate sprint meeting state in the cache. */
export function sprintMeetings(scope: TeamScope, sprintId: string) {
  return queryOptions({
    queryKey: ['sprint-meetings', scope.workspaceId, scope.teamId, sprintId],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<{
          meetings: Meeting[]
          canFacilitate: boolean
          enabled?: boolean
        }>(sprintPath(scope.teamKey, sprintId), { signal })
      ).data,
    retry: false,
    refetchInterval: 15000,
  })
}

/** Refreshes open rooms so an end on another device also closes the local UI. */
export function meetingDetails(scope: TeamScope, id: string) {
  return queryOptions({
    queryKey: ['meeting', scope.workspaceId, scope.teamId, id],
    queryFn: async ({ signal }) =>
      (
        await httpClient.get<Meeting>(meetingPath(scope.teamKey, id), {
          signal,
        })
      ).data,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.state === 'ended' ? false : 10000,
  })
}

/** Opens or retrieves the server-selected room for the sprint ceremony. */
export async function startMeeting(
  teamKey: string,
  sprintId: string,
  ceremony: Ceremony
) {
  return (
    await httpClient.post<Meeting>(sprintPath(teamKey, sprintId), { ceremony })
  ).data
}

/** Requests one short-lived admission after the participant chooses to join. */
export async function joinMeeting(teamKey: string, id: string) {
  return (await httpClient.post<Admission>(meetingPath(teamKey, id) + '/join'))
    .data
}

/** Ends the meeting for everyone through the facilitator-authorized API. */
export async function endMeeting(teamKey: string, id: string) {
  await httpClient.post(meetingPath(teamKey, id) + '/end')
}

/** Links an existing private document through the authorized meeting endpoint. */
export async function linkMeetingOutcome(
  teamKey: string,
  id: string,
  documentId: string
) {
  await httpClient.put(
    meetingPath(teamKey, id) + '/outcome/' + encodeURIComponent(documentId),
    {}
  )
}

/** Builds the workspace team's navigation path from its URL identifiers. */
export function teamPath(scope: TeamScope) {
  return (
    '/' +
    encodeURIComponent(scope.workspaceSlug) +
    '/teams/' +
    encodeURIComponent(scope.teamKey)
  )
}
