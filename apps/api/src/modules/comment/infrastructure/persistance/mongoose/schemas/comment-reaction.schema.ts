import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose'

export type CommentReactionDocument = HydratedDocument<CommentReactionModel>

/**
 * Defines an individual comment reaction document.
 * A compound unique index prevents duplicate user/emoji reactions.
 */
@Schema({ collection: 'comment_reactions', versionKey: false })
export class CommentReactionModel {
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
    type: MongooseSchema.Types.UUID,
    required: true,
    immutable: true,
    ref: 'CommentModel',
  })
  commentId!: string

  @Prop({
    type: MongooseSchema.Types.UUID,
    required: true,
    immutable: true,
    ref: 'UserModel',
  })
  userId!: string

  @Prop({ type: String, required: true, maxlength: 32, immutable: true })
  emoji!: string

  @Prop({ type: Date, required: true, immutable: true })
  createdAt!: Date
}

export const CommentReactionSchema =
  SchemaFactory.createForClass(CommentReactionModel)

CommentReactionSchema.index(
  { workspaceId: 1, commentId: 1, userId: 1, emoji: 1 },
  { unique: true, name: 'comment_reaction_user_emoji_unique' }
)

CommentReactionSchema.index(
  { workspaceId: 1, commentId: 1 },
  { name: 'comment_reaction_by_comment_idx' }
)
