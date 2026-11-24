import type { CreateCommentInput } from './create-comment.input'
import type { CreateCommentOutput } from './create-comment.output'

/** Application contract for creating comments and replies. */
export interface ICreateCommentUseCase {
  execute(input: CreateCommentInput): Promise<CreateCommentOutput>
}

export const CREATE_COMMENT_USE_CASE = Symbol('CreateCommentUseCase')
