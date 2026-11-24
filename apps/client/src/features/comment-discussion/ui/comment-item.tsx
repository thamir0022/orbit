'use client'

import { useState } from 'react'
import type { JSONContent } from '@tiptap/core'
import { formatDistanceToNow } from 'date-fns'
import {
  MessageSquareReply,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'

import type { Comment } from '@/entities/comment'
import { CommentContent } from '@/entities/comment'
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar'
import { getInitials } from '@/shared/lib/get-initials'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog'

import { CommentComposer } from './comment-composer'

interface CommentItemProps {
  readonly comment: Comment
  readonly workspaceId: string
  readonly currentUserId: string
  readonly onEdit: (
    commentId: string,
    content: JSONContent,
    revision: number
  ) => Promise<void>
  readonly onDelete: (commentId: string) => Promise<void>
  readonly onReply?: () => void
}

/** Displays a single comment with author-controlled edit and delete actions. */
export function CommentItem({
  comment,
  workspaceId,
  currentUserId,
  onEdit,
  onDelete,
  onReply,
}: CommentItemProps) {
  const [editing, setEditing] = useState(false)
  const isDeleted = comment.deletedAt !== null
  const isAuthor = comment.authorId === currentUserId
  const authorLabel = isAuthor ? 'You' : comment.author.displayName
  const canEdit = isAuthor && !isDeleted

  const handleEdit = async (content: JSONContent) => {
    await onEdit(comment.id, content, comment.revision)
    setEditing(false)
  }

  const handleDelete = async () => {
    try {
      await onDelete(comment.id)
    } catch {
      toast.error('Could not delete comment')
    }
  }

  return (
    <article
      id={`comment-${comment.id}`}
      aria-label={`Comment by ${authorLabel}`}
      className="group/comment flex min-w-0 gap-3 py-3"
    >
      <Avatar size="sm" className="mt-0.5">
        {comment.author.avatarUrl && (
          <AvatarImage src={comment.author.avatarUrl} alt="" />
        )}
        <AvatarFallback>
          {getInitials(comment.author.displayName) || '?'}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <div className="flex min-h-6 items-center gap-2">
          <span className="truncate text-sm font-medium">{authorLabel}</span>

          <time
            dateTime={comment.createdAt}
            title={new Date(comment.createdAt).toLocaleString()}
            className="shrink-0 text-xs text-muted-foreground"
          >
            {formatDistanceToNow(new Date(comment.createdAt), {
              addSuffix: true,
            })}
          </time>

          {comment.editedAt && !isDeleted && (
            <span className="text-xs text-muted-foreground">(edited)</span>
          )}

          {canEdit && !editing && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Comment options"
                  className="ml-auto opacity-100 sm:opacity-0 sm:group-hover/comment:opacity-100 sm:group-focus-within/comment:opacity-100"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setEditing(true)}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={(event) => event.preventDefault()}
                    >
                      <Trash2 className="size-4" />
                      Delete
                    </DropdownMenuItem>
                  </AlertDialogTrigger>

                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete comment?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will remove the comment content. Existing replies
                        will remain visible.
                      </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => void handleDelete()}
                      >
                        Delete comment
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className="mt-1">
          {editing && comment.content ? (
            <CommentComposer
              key={`${comment.id}:${comment.revision}`}
              workspaceId={workspaceId}
              initialContent={comment.content}
              submitLabel="Save"
              onSubmit={handleEdit}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <CommentContent content={comment.content} />
          )}
        </div>

        {!isDeleted && !editing && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {onReply && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-muted-foreground"
                onClick={onReply}
              >
                <MessageSquareReply className="size-3.5" />
                Reply
              </Button>
            )}

            {comment.reactions.map((reaction) => (
              <span
                key={reaction.emoji}
                title={`${reaction.count} reactions`}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted-foreground"
              >
                <span aria-hidden="true">{reaction.emoji}</span>
                <span>{reaction.count}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}
