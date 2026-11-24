import { model } from 'mongoose'
import { WorkspaceId } from '@/modules/workspace/domain'
import {
  UserModel,
  UserSchema,
} from '@/modules/user/infrastructure/persistence/schema/user.schema'
import { CommentTargetType } from '../../../../domain/enums/comment-target-type.enum'
import { CommentTarget } from '../../../../domain/value-objects/comment-target.vo'
import { CommentModel, CommentSchema } from '../schemas/comment.schema'
import {
  CommentReactionModel,
  CommentReactionSchema,
} from '../schemas/comment-reaction.schema'
import { MongoCommentQueryRepository } from './mongo-comment-query.repository'

it('counts active roots and replies across all pages for the requested workspace and target', async () => {
  const comments = model<CommentModel>('CommentCountSpec', CommentSchema)
  const repository = new MongoCommentQueryRepository(
    comments,
    model<CommentReactionModel>(
      'CommentCountReactionSpec',
      CommentReactionSchema
    ),
    model<UserModel>('CommentCountUserSpec', UserSchema)
  )
  const workspace = WorkspaceId.create('01934567-8901-7000-8000-000000000001')
  const target = CommentTarget.create(
    CommentTargetType.PROJECT,
    '01934567-8901-7000-8000-000000000002'
  )
  const count = jest
    .spyOn(comments.collection, 'countDocuments')
    .mockResolvedValue(37)
  await expect(repository.countActive(workspace, target)).resolves.toBe(37)
  expect(JSON.parse(JSON.stringify(count.mock.calls[0][0]))).toEqual({
    workspaceId: workspace.value,
    targetType: target.type,
    targetId: target.id,
    deletedAt: null,
  })
})
