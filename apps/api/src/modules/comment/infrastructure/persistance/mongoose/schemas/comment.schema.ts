import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose'
import { CommentTargetType } from '../../../../domain/enums/comment-target-type.enum'
import type { CommentContentDocument } from '../../../../domain/interfaces/comment-content.interface'

export type CommentDocument = HydratedDocument<CommentModel>

/**
 * Defines the tenant-scoped MongoDB document for root comments and replies.
 * Stores TipTap content as BSON and maintains audit and resolution metadata.
 */
@Schema({ collection: 'comments', timestamps: true, versionKey: false })
export class CommentModel {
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
    immutable: true,
    ref: 'WorkspaceModel',
  })
  workspaceId!: string

  @Prop({
    type: String,
    enum: Object.values(CommentTargetType),
    required: true,
    immutable: true,
  })
  targetType!: CommentTargetType

  @Prop({ type: MongooseSchema.Types.UUID, required: true, immutable: true })
  targetId!: string

  @Prop({
    type: MongooseSchema.Types.UUID,
    required: true,
    immutable: true,
    ref: 'UserModel',
  })
  authorId!: string

  @Prop({
    type: MongooseSchema.Types.UUID,
    ref: 'CommentModel',
    default: null,
    immutable: true,
  })
  parentId!: string | null

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  content!: CommentContentDocument | null

  @Prop({ type: [MongooseSchema.Types.UUID], default: [] })
  mentionedUserIds!: string[]

  @Prop({ type: Number, required: true, min: 1, default: 1 })
  revision!: number

  @Prop({ type: Date, default: null })
  editedAt!: Date | null

  @Prop({ type: Date, default: null })
  resolvedAt!: Date | null

  @Prop({ type: MongooseSchema.Types.UUID, ref: 'UserModel', default: null })
  resolvedBy!: string | null

  @Prop({ type: MongooseSchema.Types.UUID, ref: 'CommentModel', default: null })
  resolutionCommentId!: string | null

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null

  @Prop({ type: MongooseSchema.Types.UUID, ref: 'UserModel', default: null })
  deletedBy!: string | null

  // Managed by Mongoose timestamps on creation and conditional updates.
  createdAt!: Date
  updatedAt!: Date
}

export const CommentSchema = SchemaFactory.createForClass(CommentModel)

// Root feed and per-resource threads, ordered with a deterministic tie-breaker.
CommentSchema.index(
  {
    workspaceId: 1,
    targetType: 1,
    targetId: 1,
    parentId: 1,
    createdAt: -1,
    id: -1,
  },
  { name: 'comment_resource_feed_idx' }
)

// Reply lookup by root ID without scanning unrelated resources.
CommentSchema.index(
  { workspaceId: 1, parentId: 1, createdAt: 1, id: 1 },
  { name: 'comment_replies_idx' }
)
