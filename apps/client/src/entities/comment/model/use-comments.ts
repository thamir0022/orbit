'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { getComment, getCommentReplies, getComments } from '../api/comment.api'
import { commentKeys } from './comment.keys'
import type { CommentTarget } from './types'

const PAGE_LIMIT = 20

/** Loads root comments with cursor-based infinite pagination. */
export function useComments(workspaceId: string, target: CommentTarget) {
  return useInfiniteQuery({
    queryKey: commentKeys.roots(workspaceId, target),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      getComments(
        target,
        {
          cursor: pageParam ?? undefined,
          limit: PAGE_LIMIT,
        },
        signal
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(workspaceId && target.id),
    staleTime: 15_000,
  })
}

/** Lazily loads replies when the user opens a thread. */
export function useCommentReplies(
  workspaceId: string,
  target: CommentTarget,
  commentId: string,
  enabled: boolean
) {
  return useInfiniteQuery({
    queryKey: commentKeys.replies(workspaceId, target, commentId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      getCommentReplies(
        commentId,
        {
          cursor: pageParam ?? undefined,
          limit: PAGE_LIMIT,
        },
        signal
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: enabled && Boolean(workspaceId && commentId),
    staleTime: 15_000,
  })
}

/** Retrieves an individual comment by UUID. */
export function useComment(workspaceId: string, commentId: string) {
  return useQuery({
    queryKey: commentKeys.detail(workspaceId, commentId),
    queryFn: ({ signal }) => getComment(commentId, signal),
    enabled: Boolean(workspaceId && commentId),
    staleTime: 15_000,
  })
}
