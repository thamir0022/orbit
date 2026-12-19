import type { ApplicationEventPublisher } from './application-event-publisher.port'

/** Identifies the sessions or tenant membership invalidated by a committed change. */
export type WithdrawnAccess =
  | { userId: string; sessionIds: string[] }
  | { workspaceId: string; userId: string; teamId?: string }

export const ACCESS_WITHDRAWN = 'access.withdrawn'

/** Waits for subscribers to invalidate already-issued access to external services. */
export function publishAccessWithdrawal(
  publisher: ApplicationEventPublisher,
  scope: WithdrawnAccess
) {
  return publisher.publishAndWait(ACCESS_WITHDRAWN, scope)
}
