import type { DocumentContent } from '@/modules/document/domain/interfaces/document.interface'
import {
  SprintMetrics,
  SprintOutcome,
} from '../../../../domain/interfaces/sprint-snapshot.interface'
import { SprintStatus } from '@/modules/sprint/domain/enums/sprint-status.enum'
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose'

export type SprintDocument = HydratedDocument<SprintModel>

/** Stores sprint lifecycle state, audit fields, and immutable measurements. */
@Schema({
  collection: 'sprints',
  timestamps: true,
})
export class SprintModel {
  @Prop({
    required: true,
    unique: true,
    immutable: true,
    type: MongooseSchema.Types.UUID,
  })
  id!: string

  @Prop({
    required: true,
    immutable: true,
    type: MongooseSchema.Types.UUID,
    ref: 'WorkspaceModel',
  })
  workspaceId!: string

  @Prop({
    required: true,
    immutable: true,
    type: MongooseSchema.Types.UUID,
    ref: 'TeamModel',
  })
  teamId!: string

  @Prop({ type: Number, required: true, immutable: true, min: 1 })
  number!: number

  @Prop({
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 120,
  })
  name!: string

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  goal!: DocumentContent | string | null

  @Prop({ type: String, default: '' })
  goalText!: string

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  description!: DocumentContent | string | null

  @Prop({ type: String, default: '' })
  descriptionText!: string

  @Prop({
    required: true,
    type: Date,
  })
  startDate!: Date

  @Prop({
    required: true,
    type: Date,
  })
  endDate!: Date

  @Prop({
    required: true,
    type: String,
    enum: SprintStatus,
    default: SprintStatus.PLANNED,
  })
  status!: SprintStatus

  @Prop({
    required: true,
    immutable: true,
    type: MongooseSchema.Types.UUID,
    ref: 'UserModel',
  })
  createdBy!: string

  @Prop({
    type: Date,
    default: null,
  })
  startedAt!: Date | null

  @Prop({
    type: Date,
    default: null,
  })
  completedAt!: Date | null

  @Prop({
    type: Date,
    default: null,
  })
  cancelledAt!: Date | null

  @Prop({
    type: MongooseSchema.Types.UUID,
    ref: 'UserModel',
    default: null,
  })
  cancelledBy!: string | null

  @Prop({
    type: MongooseSchema.Types.Mixed,
    default: null,
  })
  commitment!: SprintMetrics | null
  @Prop({
    type: MongooseSchema.Types.Mixed,
    default: null,
  })
  outcome!: SprintOutcome | null
  @Prop({
    type: String,
    default: null,
  })
  startedBy!: string | null
  @Prop({
    type: String,
    default: null,
  })
  completedBy!: string | null
  @Prop({
    type: String,
    default: null,
    maxlength: 1000,
  })
  cancellationReason!: string | null
  @Prop({
    type: Date,
    default: null,
  })
  deletedAt!: Date | null
  @Prop({
    type: String,
    default: null,
  })
  deletedBy!: string | null

  // Managed automatically by Mongoose's timestamps option.
  createdAt!: Date
  updatedAt!: Date
}

export const SprintSchema = SchemaFactory.createForClass(SprintModel)

// Legacy rows may coexist while the startup migration assigns their numbers.
SprintSchema.index(
  { workspaceId: 1, teamId: 1, number: 1 },
  { unique: true, partialFilterExpression: { number: { $type: 'number' } } }
)

// Keep the allocation-time legacy lookup independent of numbered team history.
SprintSchema.index(
  { workspaceId: 1, teamId: 1, createdAt: 1, id: 1 },
  { partialFilterExpression: { number: null } }
)

// Team Sprint listing: newest first.
SprintSchema.index(
  {
    workspaceId: 1,
    teamId: 1,
    startDate: -1,
    // Match the stable pagination tie-breaker.
    id: 1,
  },
  {
    name: 'workspace_team_start_date_id_idx',
  }
)

// Filter a team's Sprints by status and order them by start date.
SprintSchema.index(
  {
    workspaceId: 1,
    teamId: 1,
    status: 1,
    startDate: -1,
    // Match the stable pagination tie-breaker.
    id: 1,
  },
  {
    name: 'workspace_team_status_start_date_id_idx',
  }
)

// Workspace-wide timeline, if the UI needs this query.
SprintSchema.index(
  {
    workspaceId: 1,
    startDate: -1,
    // Match the stable pagination tie-breaker.
    id: 1,
  },
  {
    name: 'workspace_start_date_id_idx',
  }
)

// Enforce no more than one active Sprint per Team.
SprintSchema.index(
  {
    workspaceId: 1,
    teamId: 1,
  },
  {
    unique: true,
    name: 'workspace_team_one_active_sprint_idx',
    partialFilterExpression: {
      status: SprintStatus.ACTIVE,
    },
  }
)
