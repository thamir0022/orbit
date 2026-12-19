/** Shared limit across API instances for a member's start and join attempts. */
export const MEETING_ADMISSION_LIMIT = Symbol('MeetingAdmissionLimit')
export interface MeetingAdmissionLimit {
  consume(workspaceId: string, userId: string): Promise<void>
}
