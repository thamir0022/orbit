import type { DeleteCommentInput } from './delete-comment.input'

/** Application contract for soft-deleting comments. */
export interface IDeleteCommentUseCase {
  execute(input: DeleteCommentInput): Promise<void>
}

export const DELETE_COMMENT_USE_CASE = Symbol('DeleteCommentUseCase')
