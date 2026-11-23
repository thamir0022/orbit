import type { UpdateCommentInput } from './update-comment.input'
import type { UpdateCommentOutput } from './update-comment.output'

/** Application contract for editing an existing comment. */
export interface IUpdateCommentUseCase {
  execute(input: UpdateCommentInput): Promise<UpdateCommentOutput>
}

export const UPDATE_COMMENT_USE_CASE = Symbol('UpdateCommentUseCase')
