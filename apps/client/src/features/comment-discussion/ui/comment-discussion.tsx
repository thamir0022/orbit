'use client'

import { useId } from 'react'
import type { JSONContent } from '@tiptap/core'
import { Empty, EmptyDescription } from '@/shared/ui/empty'
import { toast } from 'sonner'

import { useComments } from '@/entities/comment'
import type { CommentTarget } from '@/entities/comment'
import { Button } from '@/shared/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleHeadingButton,
} from '@/shared/ui/collapsible'
import { Skeleton } from '@/shared/ui/skeleton'
import { cn } from '@/shared/lib/utils'

import { useCommentMutations } from '@/features/comment-discussion/model/use-comment-mutations'
import { CommentComposer } from '@/features/comment-discussion/ui/comment-composer'
import { CommentThread } from '@/features/comment-discussion/ui/comment-thread'

export interface CommentDiscussionProps {
  readonly workspaceId: string
  readonly currentUserId: string
  readonly target: CommentTarget
  readonly className?: string
}

/**
 * Resource-independent discussion interface for Work Items and Projects.
 * Stories and Epics use the Work Item target and their stable UUID.
 */
export function CommentDiscussion({
  workspaceId,
  currentUserId,
  target,
  className,
}: CommentDiscussionProps) {
  const headingId = useId()
  const commentsQuery = useComments(workspaceId, target)
  const mutations = useCommentMutations(workspaceId, target)
  const totalCount = commentsQuery.data?.pages[0]?.totalCount

  const comments =
    commentsQuery.data?.pages.flatMap((page) => page.comments) ?? []

  const handleCreate = async (content: JSONContent) => {
    try {
      await mutations.create.mutateAsync({
        targetType: target.type,
        targetId: target.id,
        content,
      })
    } catch (error) {
      toast.error('Could not post comment')
      throw error
    }
  }

  const handleReply = async (parentId: string, content: JSONContent) => {
    try {
      await mutations.create.mutateAsync({
        targetType: target.type,
        targetId: target.id,
        parentId,
        content,
      })
    } catch (error) {
      toast.error('Could not post reply')
      throw error
    }
  }

  const handleEdit = async (
    commentId: string,
    content: JSONContent,
    revision: number
  ) => {
    try {
      await mutations.update.mutateAsync({
        commentId,
        content,
        revision,
      })
    } catch (error) {
      toast.error('Could not update comment. Please try again.')
      throw error
    }
  }

  const handleDelete = async (commentId: string) => {
    await mutations.remove.mutateAsync(commentId)
  }

  return (
    <section
      aria-labelledby={headingId}
      className={cn('flex min-w-0 flex-col gap-5', className)}
    >
      <Collapsible defaultOpen>
        <h2 id={headingId}>
          <CollapsibleHeadingButton>
            Comments
            {totalCount !== undefined && (
              <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">
                {totalCount}
              </span>
            )}
          </CollapsibleHeadingButton>
        </h2>
        <CollapsibleContent
          forceMount
          className="mt-3 space-y-5 data-[state=closed]:hidden"
        >
          <div aria-live="polite" aria-relevant="additions text">
            {commentsQuery.isPending && (
              <div
                role="status"
                aria-label="Loading comments"
                className="space-y-5"
              >
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="flex gap-3">
                    <Skeleton className="size-6 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-full max-w-md" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {commentsQuery.isError && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/30 p-4"
              >
                <p className="text-sm text-destructive">
                  Unable to load this discussion.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => void commentsQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            )}

            {commentsQuery.isSuccess && comments.length === 0 && (
              <Empty className="items-start rounded-none border-0 p-0 text-left">
                <EmptyDescription>No comments yet.</EmptyDescription>
              </Empty>
            )}

            {comments.length > 0 && (
              <div role="feed" aria-label="Discussion comments">
                {comments.map((comment) => (
                  <CommentThread
                    key={comment.id}
                    comment={comment}
                    workspaceId={workspaceId}
                    currentUserId={currentUserId}
                    target={target}
                    onCreateReply={handleReply}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}

            {commentsQuery.hasNextPage && (
              <div className="pt-3 text-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={commentsQuery.isFetchingNextPage}
                  onClick={() => void commentsQuery.fetchNextPage()}
                >
                  {commentsQuery.isFetchingNextPage
                    ? 'Loading…'
                    : 'Load older comments'}
                </Button>
              </div>
            )}
          </div>

          <CommentComposer
            workspaceId={workspaceId}
            submitLabel="Comment"
            disabled={!workspaceId || !target.id}
            onSubmit={handleCreate}
          />
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}
