import { Injectable, type OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Schema, type QueryFilter } from 'mongoose'
import { UuidUtil } from '@/shared/utils'
import type {
  MeetingRepository,
  MeetingScope,
} from '../../application/meeting-repository.port'
import {
  ceremonies,
  type Ceremony,
  type MeetingSummary,
  MeetingClosed,
} from '../../domain/meeting'

type MeetingRecord = Omit<MeetingSummary, 'id'> &
  MeetingScope & { _id: string; facilitatorId: string; outcomeOwnerId?: string }
export const MEETING_MODEL = 'SprintMeeting'
export const MeetingSchema = new Schema<MeetingRecord>(
  {
    _id: { type: String, required: true },
    workspaceId: { type: String, required: true },
    teamId: { type: String, required: true },
    sprintId: { type: String, required: true },
    ceremony: { type: String, enum: ceremonies, required: true },
    facilitatorId: { type: String, required: true },
    outcomeOwnerId: String,
    outcomeDocumentId: String,
    state: { type: String, enum: ['open', 'ending', 'ended'], required: true },
  },
  { versionKey: false, timestamps: true }
)
MeetingSchema.index(
  { workspaceId: 1, teamId: 1, sprintId: 1, ceremony: 1 },
  {
    unique: true,
    partialFilterExpression: { state: { $in: ['open', 'ending'] } },
  }
)
MeetingSchema.index({ workspaceId: 1, teamId: 1, sprintId: 1, _id: -1 })
MeetingSchema.index(
  { state: 1 },
  { partialFilterExpression: { state: 'ending' } }
)

function summary(row: MeetingRecord, readerId?: string): MeetingSummary {
  return {
    id: row._id,
    sprintId: row.sprintId,
    ceremony: row.ceremony,
    state: row.state,
    ...(readerId && row.outcomeOwnerId === readerId && row.outcomeDocumentId
      ? { outcomeDocumentId: row.outcomeDocumentId }
      : {}),
  }
}

/** MongoDB enforces one unfinished ceremony even across concurrent API instances. */
@Injectable()
export class MongoMeetingRepository implements MeetingRepository, OnModuleInit {
  constructor(
    @InjectModel(MEETING_MODEL) private readonly model: Model<MeetingRecord>
  ) {}

  async onModuleInit() {
    await this.model.createIndexes()
  }

  async list(scope: MeetingScope, sprintId: string) {
    const rows = await this.model
      .find({ ...scope, sprintId, state: { $in: ['open', 'ending'] } })
      .sort({ _id: -1 })
      .lean()
    return rows.map((row) => summary(row))
  }

  /** Returns only the identifiers needed by the background cleanup pass. */
  async *ending() {
    const cursor = this.model
      .find({ state: 'ending' })
      .select('_id workspaceId teamId')
      .lean()
      .cursor()
    for await (const row of cursor)
      yield { id: row._id, workspaceId: row.workspaceId, teamId: row.teamId }
  }

  async start(
    scope: MeetingScope,
    sprintId: string,
    ceremony: Ceremony,
    facilitatorId: string
  ) {
    const filter: QueryFilter<MeetingRecord> = {
      ...scope,
      sprintId,
      ceremony,
      state: { $in: ['open', 'ending'] },
    }
    // Concurrent upserts may both observe an empty slot before the unique index arbitrates.
    try {
      const row = await this.model
        .findOneAndUpdate(
          filter,
          {
            $setOnInsert: {
              ...scope,
              sprintId,
              ceremony,
              facilitatorId,
              _id: UuidUtil.generate(),
              state: 'open',
            },
          },
          { upsert: true, returnDocument: 'after' }
        )
        .lean()
        .orFail()
      if (row.state !== 'open') throw new MeetingClosed()
      return summary(row)
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 11000))
        throw error
      const winner = await this.model.findOne(filter).lean()
      if (winner?.state !== 'open') throw new MeetingClosed()
      return summary(winner)
    }
  }

  async find(scope: MeetingScope, id: string, readerId?: string) {
    const row = await this.model.findOne({ ...scope, _id: id }).lean()
    return row && summary(row, readerId)
  }

  /** Links private notes only while the retrospective is open. */
  async linkOutcome(
    scope: MeetingScope,
    id: string,
    ownerId: string,
    documentId: string
  ) {
    const result = await this.model.updateOne(
      { ...scope, _id: id, state: 'open', ceremony: 'retrospective' },
      { $set: { outcomeOwnerId: ownerId, outcomeDocumentId: documentId } }
    )
    return result.matchedCount === 1
  }

  async beginEnd(scope: MeetingScope, id: string) {
    const row = await this.model
      .findOneAndUpdate(
        { ...scope, _id: id, state: 'open' },
        {
          $set: { state: 'ending' },
        },
        { returnDocument: 'after' }
      )
      .lean()
    return row ? summary(row) : this.find(scope, id)
  }

  async finishEnd(scope: MeetingScope, id: string) {
    await this.model.updateOne(
      { ...scope, _id: id, state: 'ending' },
      { $set: { state: 'ended' } }
    )
  }
}
