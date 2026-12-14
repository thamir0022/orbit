'use client'

import { useState } from 'react'
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import {
  getStorySubtasks,
  createSubtask,
  deleteSubtask,
  setSubtaskStatus,
} from '@/entities/story/api/story-subtasks.api'
import { storyQueryKeys } from '@/entities/story/api/story-query-keys'
import { getStoryStatusLabel } from '@/features/story-list/model/story-presentation'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Input } from '@/shared/ui/input'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/shared/ui/alert-dialog'

/** Lists a story's child tasks and keeps a failed creation available for retry. */
export function StorySubtasks({
  workspaceId,
  teamKey,
  storyKey,
}: {
  workspaceId: string
  teamKey: string
  storyKey: string
}) {
  const client = useQueryClient()
  const [title, setTitle] = useState('')
  const [removalKey, setRemovalKey] = useState<string | null>(null)
  const queryKey = [
    ...storyQueryKeys.detail(workspaceId, teamKey, storyKey),
    'subtasks',
  ]
  const list = useInfiniteQuery({
    queryKey,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getStorySubtasks(teamKey, storyKey, pageParam, signal),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  })
  const refresh = () => client.invalidateQueries({ queryKey })
  const create = useMutation({
    mutationFn: (value: string) => createSubtask(teamKey, storyKey, value),
    meta: { handlesError: true },
    onSuccess: async () => {
      setTitle('')
      await refresh()
    },
  })
  const update = useMutation({
    mutationFn: ({ key, done }: { key: string; done: boolean }) =>
      setSubtaskStatus(teamKey, storyKey, key, done ? 'done' : 'todo'),
    onSuccess: refresh,
    meta: { handlesError: true },
  })
  const tasks = list.data?.pages.flatMap((page) => page.items) ?? []
  const remove = useMutation({
    mutationFn: deleteSubtask,
    meta: { handlesError: true },
    onSuccess: async () => {
      setRemovalKey(null)
      await refresh()
    },
  })
  return (
    <section
      className="mt-8 space-y-4 border-t pt-6"
      aria-labelledby="subtasks-heading"
    >
      <h2 id="subtasks-heading" className="text-lg font-semibold">
        Subtasks
      </h2>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (title.trim() && !create.isPending) create.mutate(title.trim())
        }}
      >
        <label htmlFor="subtask-title" className="sr-only">
          Subtask title
        </label>
        <Input
          id="subtask-title"
          className="min-w-36 flex-1"
          placeholder="Subtask title"
          maxLength={250}
          required
          value={title}
          disabled={create.isPending}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button type="submit" disabled={!title.trim() || create.isPending}>
          Add subtask
        </Button>
      </form>
      {create.error && (
        <p role="alert" className="text-sm text-destructive">
          {create.error.message}
        </p>
      )}
      {list.isPending && <p role="status">Loading subtasks…</p>}
      {list.isSuccess && !tasks.length && (
        <p className="text-sm text-muted-foreground">No subtasks yet.</p>
      )}
      {tasks.length > 0 && (
        <ul aria-label="Story subtasks" className="divide-y">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-start gap-3 py-3">
              <Checkbox
                className="mt-1"
                checked={task.status === 'done'}
                aria-label={`${task.status === 'done' ? 'Reopen' : 'Complete'} ${task.key}: ${task.title}`}
                disabled={update.isPending}
                onCheckedChange={(checked) =>
                  update.mutate({ key: task.key, done: checked === true })
                }
              />
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{task.title}</p>
                <p className="text-sm text-muted-foreground">
                  {task.key} · {getStoryStatusLabel(task.status)} ·{' '}
                  {task.assignee?.displayName ?? 'Unassigned'}
                </p>
              </div>
              <Button
                className="ml-auto"
                variant="ghost"
                size="sm"
                aria-label={`Remove ${task.key}`}
                onClick={() => {
                  remove.reset()
                  setRemovalKey(task.key)
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {update.error && (
        <p role="alert" className="text-sm text-destructive">
          {update.error.message}
        </p>
      )}
      {list.isError && (
        <p role="alert" className="text-sm text-destructive">
          {list.error.message}
        </p>
      )}
      {list.isError && !list.isFetchNextPageError && (
        <Button variant="outline" onClick={() => void list.refetch()}>
          Retry loading subtasks
        </Button>
      )}
      {list.hasNextPage && (
        <Button
          variant="outline"
          disabled={list.isFetching}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? 'Loading…' : 'Load more subtasks'}
        </Button>
      )}
      <AlertDialog
        open={removalKey !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemovalKey(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removalKey}?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the subtask from this story.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {remove.error && (
            <p role="alert" className="text-sm text-destructive">
              {remove.error.message}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (removalKey) remove.mutate(removalKey)
              }}
            >
              Remove subtask
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
