import type { GetCommentsInput } from './get-comments.input'
import type { GetCommentsOutput } from './get-comments.output'

/** Application contract for reading a resource's root comments. */
export interface IGetCommentsUseCase {
  execute(input: GetCommentsInput): Promise<GetCommentsOutput>
}

export const GET_COMMENTS_USE_CASE = Symbol('GetCommentsUseCase')
