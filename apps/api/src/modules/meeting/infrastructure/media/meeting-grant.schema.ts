import { Schema } from 'mongoose'

/** Server-side identity mapping used for disconnection and retry, including unspent grants. */
export class MeetingGrantModel {
  _id!: string
  generation!: string
  workspaceId!: string
  teamId!: string
  meetingId!: string
  userId!: string
  sessionId!: string
  pending!: boolean
  nextCheckAt!: Date
}

export const MeetingGrantSchema = new Schema<MeetingGrantModel>(
  {
    _id: { type: String, required: true },
    generation: { type: String, required: true },
    workspaceId: { type: String, required: true },
    teamId: { type: String, required: true },
    meetingId: { type: String, required: true },
    userId: { type: String, required: true },
    sessionId: { type: String, required: true },
    pending: { type: Boolean, required: true },
    nextCheckAt: { type: Date, required: true },
  },
  { versionKey: false }
)

MeetingGrantSchema.index({ workspaceId: 1, userId: 1, teamId: 1 })
MeetingGrantSchema.index({ userId: 1, sessionId: 1 })
MeetingGrantSchema.index({ workspaceId: 1, teamId: 1, meetingId: 1 })
MeetingGrantSchema.index({ nextCheckAt: 1 })
