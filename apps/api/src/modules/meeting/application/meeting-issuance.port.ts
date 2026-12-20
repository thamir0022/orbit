import type { MeetingScope } from './meeting-repository.port'

export const MEETING_ISSUANCE = Symbol('MeetingIssuance')

/** Tracks issued identities until the provider has invalidated their room access. */
export interface MeetingIssuance {
  record(
    scope: MeetingScope,
    meetingId: string,
    userId: string,
    sessionId: string
  ): Promise<void>
  revokeMeeting(scope: MeetingScope, meetingId: string): Promise<void>
}
