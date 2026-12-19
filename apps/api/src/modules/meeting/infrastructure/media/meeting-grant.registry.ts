import { Inject, Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, type QueryFilter } from 'mongoose'
import { UuidUtil } from '@/shared/utils'
import { DomainException } from '@/shared/domain'
import type { MeetingIssuance } from '../../application/meeting-issuance.port'
import type { MeetingScope } from '../../application/meeting-repository.port'
import {
  MEETING_MEDIA,
  type MeetingMedia,
} from '../../application/meeting-media.port'
import { MeetingGrantModel } from './meeting-grant.schema'

export const GRANT_CHECK_INTERVAL_MS = 30_000

/** Persists an identity before signing and removes it only after provider acknowledgement. */
@Injectable()
export class MeetingGrantRegistry implements MeetingIssuance {
  constructor(
    @InjectModel(MeetingGrantModel.name)
    private readonly grants: Model<MeetingGrantModel>,
    @Inject(MEETING_MEDIA) private readonly media: MeetingMedia
  ) {}

  async record(
    scope: MeetingScope,
    meetingId: string,
    userId: string,
    sessionId: string
  ) {
    const row = await this.grants
      .findOneAndUpdate(
        { _id: [meetingId, userId, sessionId].join('/') },
        {
          $setOnInsert: {
            ...scope,
            meetingId,
            userId,
            sessionId,
            generation: UuidUtil.generate(),
            pending: false,
            nextCheckAt: new Date(Date.now() + GRANT_CHECK_INTERVAL_MS),
          },
        },
        { upsert: true, returnDocument: 'after' }
      )
      .lean()
      .orFail()
    if (row.pending)
      throw new DomainException({
        code: 'MEETING_ACCESS_REVOKING',
        statusCode: 409,
        message: 'Meeting access is being revoked.',
      })
  }

  async revokeMeeting(scope: MeetingScope, meetingId: string) {
    await this.revokeWhere({ ...scope, meetingId })
  }

  /** Mark the entire affected set first, so a later retry can finish a partial eviction. */
  async revokeWhere(scope: QueryFilter<MeetingGrantModel>) {
    await this.grants.updateMany(scope, {
      $set: { pending: true, nextCheckAt: new Date() },
    })
    let failed = false
    for await (const row of this.grants
      .find({ ...scope, pending: true })
      .lean()
      .cursor()) {
      try {
        await this.evict(row)
      } catch {
        failed = true
      }
    }
    if (failed)
      throw new DomainException({
        code: 'MEETING_REVOCATION_PENDING',
        statusCode: 503,
        message: 'Meeting disconnections are pending. Please retry.',
      })
  }

  /** A generation match preserves a subsequent issuance after a concurrent revocation retry. */
  async evict(row: MeetingGrantModel) {
    await this.media.removeParticipant(row.meetingId, row.userId, row.sessionId)
    await this.grants.deleteOne({
      _id: row._id,
      generation: row.generation,
      pending: true,
    })
  }
}
