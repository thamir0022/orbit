import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Schema as MongooseSchema } from 'mongoose'

const counter = {
  type: Number,
  required: true,
  min: 0,
  validate: Number.isSafeInteger,
}

/** Workspace-owned counters stored independently from the plan's configurable limits. */
@Schema({
  collection: 'workspace_usage',
  timestamps: true,
  versionKey: false,
  id: false,
})
export class WorkspaceUsageModel {
  @Prop({
    type: MongooseSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  id!: string

  @Prop({
    type: MongooseSchema.Types.UUID,
    required: true,
    unique: true,
    immutable: true,
  })
  workspaceId!: string

  @Prop({ ...counter })
  projects!: number

  @Prop({ ...counter })
  teams!: number

  @Prop({ ...counter, min: 1 })
  members!: number

  @Prop({ ...counter })
  storageBytes!: number

  @Prop({ ...counter })
  reservedStorageBytes!: number
}

export const WorkspaceUsageSchema =
  SchemaFactory.createForClass(WorkspaceUsageModel)
