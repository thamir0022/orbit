import type { CommentTarget } from './types'

/** Centralized cache keys for workspace-scoped discussions. */
export const commentKeys = {
  all: ['comments'] as const,

  workspace: (workspaceId: string) =>
    [...commentKeys.all, workspaceId] as const,

  target: (workspaceId: string, target: CommentTarget) =>
    [...commentKeys.workspace(workspaceId), target.type, target.id] as const,

  roots: (workspaceId: string, target: CommentTarget) =>
    [...commentKeys.target(workspaceId, target), 'roots'] as const,

  replies: (workspaceId: string, target: CommentTarget, commentId: string) =>
    [...commentKeys.target(workspaceId, target), 'replies', commentId] as const,

  detail: (workspaceId: string, commentId: string) =>
    [...commentKeys.workspace(workspaceId), 'detail', commentId] as const,
} as const
