import type { Ceremony, MeetingSummary } from '../domain/meeting'

export interface MeetingScope {
  workspaceId: string
  teamId: string
}

export const MEETING_REPOSITORY = Symbol('MeetingRepository')

/** Every lookup includes the authorized team and workspace. */
export interface MeetingRepository {
  /** Streams unfinished room closures to the recovery worker after a restart. */
  ending(): AsyncIterable<MeetingScope & { id: string }>
  list(scope: MeetingScope, sprintId: string): Promise<MeetingSummary[]>
  start(
    scope: MeetingScope,
    sprintId: string,
    ceremony: Ceremony,
    facilitatorId: string
  ): Promise<MeetingSummary>
  find(
    scope: MeetingScope,
    id: string,
    readerId?: string
  ): Promise<MeetingSummary | null>
  linkOutcome(
    scope: MeetingScope,
    id: string,
    ownerId: string,
    documentId: string
  ): Promise<boolean>
  beginEnd(scope: MeetingScope, id: string): Promise<MeetingSummary | null>
  finishEnd(scope: MeetingScope, id: string): Promise<void>
}
