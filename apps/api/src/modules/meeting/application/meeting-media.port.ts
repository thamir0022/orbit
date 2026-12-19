/** Injection token for conferencing operations used by meeting lifecycle and revocation. */
export const MEETING_MEDIA = Symbol('MEETING_MEDIA')

/** Bridges Orbit's meeting identity and admission policy to a conferencing provider. */
export interface MeetingMedia {
  readonly enabled: boolean
  /** Checks whether this workspace participates in the configured pilot. */
  admitsWorkspace(workspaceId: string): boolean
  /** Ensures a bounded conference exists for an open meeting. */
  ensureRoom(meetingId: string): Promise<void>
  /** Issues a short-lived participant credential after Orbit authorizes the session. */
  grant(
    meetingId: string,
    userId: string,
    sessionId: string,
    displayName?: string
  ): Promise<{ serverUrl: string; token: string }>
  /** Disconnects a session and invalidates its outstanding provider grants. */
  removeParticipant(
    meetingId: string,
    userId: string,
    sessionId: string
  ): Promise<void>
  /** Closes the provider room; repeated closure is safe. */
  closeRoom(meetingId: string): Promise<void>
}
