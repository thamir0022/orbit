import { DomainException } from '@/shared/domain'

export const ceremonies = ['review', 'retrospective'] as const
export type Ceremony = (typeof ceremonies)[number]
export type MeetingState = 'open' | 'ending' | 'ended'

/** Public meeting identity and lifecycle, independent of transport credentials. */
export interface MeetingSummary {
  readonly outcomeDocumentId?: string
  id: string
  sprintId: string
  ceremony: Ceremony
  state: MeetingState
}

export class MeetingNotFound extends DomainException {
  constructor() {
    super({
      code: 'MEETING_NOT_FOUND',
      statusCode: 404,
      message: 'Meeting not found.',
    })
  }
}

export class MeetingClosed extends DomainException {
  constructor() {
    super({
      code: 'MEETING_CLOSED',
      statusCode: 409,
      message: 'This meeting has closed.',
    })
  }
}
