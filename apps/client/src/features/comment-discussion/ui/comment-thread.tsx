'use client'

import { useState } from 'react'
import type { JSONContent } from '@tiptap/core'
import { ChevronDown, ChevronUp } from 'lucide-react'

import type { Comment, CommentTarget } from '@/entities/comment'
import { useCommentReplies } from '@/entities/comment'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

import { CommentItem } from './comment-item'
import { CommentComposer } from './comment-composer'

interface CommentThreadProps {
  readonly comment: Comment
  readonly workspaceId: string
  readonly currentUserId: string
  readonly target: CommentTarget
  readonly onCreateReply: (
    parentId: string,
    content: JSONContent
  ) => Promise<void>
  readonly onEdit: (
    commentId: string,
    content: JSONContent,
    revision: number
  ) => Promise<void>
  readonly onDelete: (commentId: string) => Promise<void>
}

/**
 * Displays one root discussion and lazily loads its chronological replies.
 * Replies always reference the root, keeping the conversation flat.
 */
export function CommentThread({
  comment,
  workspaceId,
  currentUserId,
  target,
  onCreateReply,
  onEdit,
  onDelete,
}: CommentThreadProps) {
  const [expanded, setExpanded] = useState(false)
  const [replying, setReplying] = useState(false)

  const repliesQuery = useCommentReplies(
    workspaceId,
    target,
    comment.id,
    expanded
  )

  const replies = repliesQuery.data?.pages.flatMap((page) => page.replies) ?? []

  const startReply = () => {
    setExpanded(true)
    setReplying(true)
  }

  const submitReply = async (content: JSONContent) => {
    await onCreateReply(comment.id, content)
    setReplying(false)
  }

  return (
    <div className="border-b border-border/60 last:border-b-0">
      <CommentItem
        comment={comment}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        onEdit={onEdit}
        onDelete={onDelete}
        onReply={comment.deletedAt ? undefined : startReply}
      />

      {comment.replyCount > 0 && (
        <div className="mb-2 pl-9">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            aria-expanded={expanded}
            aria-controls={`thread-${comment.id}`}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
            {expanded
              ? 'Hide replies'
              : `Show ${comment.replyCount} ${
                  comment.replyCount === 1 ? 'reply' : 'replies'
                }`}
          </Button>
        </div>
      )}

      {expanded && (
        <div
          id={`thread-${comment.id}`}
          className="mb-3 ml-3 border-l border-border/80 pl-5 sm:ml-6"
        >
          {repliesQuery.isPending && (
            <div
              role="status"
              aria-label="Loading replies"
              className="space-y-3 py-3"
            >
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
            </div>
          )}

          {repliesQuery.isError && (
            <div role="alert" className="py-2">
              <p className="text-sm text-destructive">
                Unable to load replies.
              </p>
              <Button
                type="button"
                size="xs"
                variant="outline"
                className="mt-2"
                onClick={() => void repliesQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          )}

          {replies.length > 0 && (
            <div className="divide-y divide-border/40">
              {replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  workspaceId={workspaceId}
                  currentUserId={currentUserId}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onReply={comment.deletedAt ? undefined : startReply}
                />
              ))}
            </div>
          )}

          {repliesQuery.hasNextPage && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              disabled={repliesQuery.isFetchingNextPage}
              onClick={() => void repliesQuery.fetchNextPage()}
            >
              {repliesQuery.isFetchingNextPage
                ? 'Loading…'
                : 'Load more replies'}
            </Button>
          )}

          {replying && !comment.deletedAt && (
            <div className="mt-3">
              <CommentComposer
                workspaceId={workspaceId}
                placeholder="Write a reply or type / for commands…"
                submitLabel="Reply"
                onSubmit={submitReply}
                onCancel={() => setReplying(false)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
