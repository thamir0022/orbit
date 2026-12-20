import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Schema } from 'mongoose'
import { DomainException } from '@/shared/domain'
import type { MeetingAdmissionLimit } from '../../application/meeting-admission-limit.port'

interface Window {
  _id: string
  count: number
  expiresAt: Date
}
export const MEETING_WINDOW = 'MeetingAdmissionWindow'
export const MeetingWindowSchema = new Schema<Window>(
  {
    _id: String,
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { versionKey: false }
)

/** Uses one expiring, atomic counter per actor, workspace and minute. */
@Injectable()
export class MongoMeetingAdmissionLimit implements MeetingAdmissionLimit {
  constructor(
    @InjectModel(MEETING_WINDOW) private readonly windows: Model<Window>
  ) {}

  /** Bounds external provider requests even if several API instances receive retries. */
  async consume(workspaceId: string, userId: string) {
    const minute = Math.floor(Date.now() / 60000)
    const window = await this.windows
      .findOneAndUpdate(
        { _id: [workspaceId, userId, minute].join('/') },
        {
          $inc: { count: 1 },
          $setOnInsert: { expiresAt: new Date((minute + 2) * 60000) },
        },
        { upsert: true, returnDocument: 'after' }
      )
      .lean()
      .orFail()
    if (window.count > 20)
      throw new DomainException({
        code: 'MEETING_ADMISSION_LIMIT',
        message: 'Too many meeting requests. Try again in a minute.',
        statusCode: 429,
      })
  }
}
