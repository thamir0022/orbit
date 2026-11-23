import { model, Types } from 'mongoose'
import { CommentTargetType } from '../../../../domain/enums/comment-target-type.enum'
import { CommentModel, CommentSchema } from '../schemas/comment.schema'
import { CommentMapper } from './comment.mapper'

describe('CommentMapper', () => {
  const Comments = model<CommentModel>('CommentMapperSpec', CommentSchema)
  const commentId = '01934567-8901-7000-8000-000000000001'
  const authorId = '01934567-8901-7000-8000-000000000002'
  const targetId = '01934567-8901-7000-8000-000000000003'
  const workspaceId = '01934567-8901-7000-8000-000000000004'

  it('restores persisted UUIDs as the string IDs used for author and thread checks', () => {
    const document = Comments.hydrate({
      id: new Types.UUID(commentId),
      workspaceId: new Types.UUID(workspaceId),
      targetType: CommentTargetType.PROJECT,
      targetId: new Types.UUID(targetId),
      authorId: new Types.UUID(authorId),
      content: {
        type: 'doc',
        content: [{ type: 'text', text: 'Project update' }],
      },
      createdAt: new Date(0),
      updatedAt: new Date(0),
    })

    const comment = CommentMapper.toDomain(document)

    expect(comment.authorId.value).toBe(authorId)
    expect(comment.target.id).toBe(targetId)
    expect(comment.id.value).toBe(commentId)
    expect(comment.workspaceId.value).toBe(workspaceId)
  })
})
