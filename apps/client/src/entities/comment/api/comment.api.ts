import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

import type {
  Comment,
  CommentPage,
  CommentRepliesPage,
  CommentPageParams,
  CommentTarget,
  CreateCommentInput,
  UpdateCommentInput,
} from '../model/types'

function buildQuery(
  params: CommentPageParams & {
    target?: CommentTarget
  }
): string {
  const search = new URLSearchParams()

  if (params.target) {
    search.set('targetType', params.target.type)
    search.set('targetId', params.target.id)
  }

  if (params.limit !== undefined) {
    search.set('limit', String(params.limit))
  }

  if (params.cursor) {
    search.set('cursor', params.cursor)
  }

  return search.toString()
}

/** Fetches root comments for a resource. */
export async function getComments(
  target: CommentTarget,
  params: CommentPageParams = {},
  signal?: AbortSignal
): Promise<CommentPage> {
  const query = buildQuery({ ...params, target })

  const { data } = await httpClient.get<CommentPage>(
    `${API_ROUTES.COMMENTS.BASE}?${query}`,
    { signal }
  )

  return data
}

/** Fetches chronological replies for one root comment. */
export async function getCommentReplies(
  commentId: string,
  params: CommentPageParams = {},
  signal?: AbortSignal
): Promise<CommentRepliesPage> {
  const query = buildQuery(params)
  const path = API_ROUTES.COMMENTS.REPLIES(commentId)

  const { data } = await httpClient.get<CommentRepliesPage>(
    query ? `${path}?${query}` : path,
    { signal }
  )

  return data
}

/** Fetches one comment using its stable UUID. */
export async function getComment(
  commentId: string,
  signal?: AbortSignal
): Promise<Comment> {
  const { data } = await httpClient.get<{ comment: Comment }>(
    API_ROUTES.COMMENTS.BY_ID(commentId),
    { signal }
  )

  return data.comment
}

/** Creates a root comment or a reply. */
export async function createComment(input: CreateCommentInput): Promise<void> {
  await httpClient.post(API_ROUTES.COMMENTS.BASE, input)
}

/** Updates author-owned comment content. */
export async function updateComment({
  commentId,
  ...input
}: UpdateCommentInput): Promise<void> {
  await httpClient.patch(API_ROUTES.COMMENTS.BY_ID(commentId), input)
}

/** Soft-deletes an author-owned comment. */
export async function deleteComment(commentId: string): Promise<void> {
  await httpClient.delete(API_ROUTES.COMMENTS.BY_ID(commentId))
}
