import type { GetCommentInput } from './get-comment.input'
import type { GetCommentOutput } from './get-comment.output'

/** Application contract for retrieving one comment. */
export interface IGetCommentUseCase {
  execute(input: GetCommentInput): Promise<GetCommentOutput>
}

export const GET_COMMENT_USE_CASE = Symbol('GetCommentUseCase')
