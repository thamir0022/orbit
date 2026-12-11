'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  createComment,
  deleteComment,
  updateComment,
} from '@/entities/comment/api/comment.api'
import { commentKeys } from '@/entities/comment/model/comment.keys'
import type {
  CommentTarget,
  CreateCommentInput,
  UpdateCommentInput,
} from '@/entities/comment/model/types'

/**
 * Manages comment mutations and synchronizes the resource-scoped
 * TanStack Query cache after successful writes.
 */
export function useCommentMutations(
  workspaceId: string,
  target: CommentTarget
) {
  const queryClient = useQueryClient()

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: commentKeys.target(workspaceId, target),
    })

    await queryClient.invalidateQueries({
      queryKey: commentKeys.workspace(workspaceId),
      predicate: (query) => query.queryKey[2] === 'detail',
    })
  }

  const create = useMutation({
    meta: { handlesError: true },
    mutationFn: (input: CreateCommentInput) => createComment(input),
    onSuccess: invalidate,
  })

  const update = useMutation({
    meta: { handlesError: true },
    mutationFn: (input: UpdateCommentInput) => updateComment(input),
    onSuccess: async () => {
      await invalidate()
      toast.success('Comment updated')
    },
  })

  const remove = useMutation({
    meta: { handlesError: true },
    mutationFn: (commentId: string) => deleteComment(commentId),
    onSuccess: async () => {
      await invalidate()
      toast.success('Comment deleted')
    },
  })

  return { create, update, remove }
}
