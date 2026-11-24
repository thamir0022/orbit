import type { GetCommentRepliesInput } from './get-comment-replies.input'
import type { GetCommentRepliesOutput } from './get-comment-replies.output'

/** Application contract for retrieving a root comment's replies. */
export interface IGetCommentRepliesUseCase {
  execute(input: GetCommentRepliesInput): Promise<GetCommentRepliesOutput>
}

export const GET_COMMENT_REPLIES_USE_CASE = Symbol('GetCommentRepliesUseCase')
