'use client'

import type { JSONContent } from '@/shared/lib/tiptap'
import { useState } from 'react'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  completeSprint,
  getSprintSummary,
  invalidateSprintPlanning,
  sprintPlanningKey,
  startSprint,
  teamSprintOptions,
  type Sprint,
} from '../api/sprint-planning.api'

/** Confirms the disposition of unfinished work before freezing the sprint. */
function CloseSprintDialog({
  sprint,
  unfinished,
  teamId,
  workspaceId,
}: {
  sprint: Sprint
  unfinished: number
  teamId: string
  workspaceId: string
}) {
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState('')
  const client = useQueryClient()
  const targets = useInfiniteQuery({
    ...teamSprintOptions(workspaceId, teamId, sprint.startDate),
    enabled: open && unfinished > 0,
  })
  const mutation = useMutation({
    mutationFn: () =>
      completeSprint(teamId, sprint.id, unfinished > 0 ? target : undefined),
    onSuccess: async () => {
      setOpen(false)
      await invalidateSprintPlanning(client, workspaceId, teamId)
    },
    onError: () => {
      void invalidateSprintPlanning(client, workspaceId, teamId)
    },
  })
  const options = targets.data?.pages.flatMap((page) => page.sprints) ?? []
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) return
        setOpen(next)
        if (next) {
          setTarget('')
          mutation.reset()
        }
      }}
    >
      <DialogTrigger render={<Button size="sm">Complete sprint</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Complete {sprint.name}?</DialogTitle>
          <DialogDescription>
            {unfinished
              ? `Move ${unfinished} unfinished ${unfinished === 1 ? 'item' : 'items'} to a later planned sprint. Completed work stays in this sprint’s history.`
              : 'All work is accounted for. Completing this sprint saves its final outcome.'}
          </DialogDescription>
        </DialogHeader>
        {unfinished > 0 && (
          <div className="grid gap-2">
            <Label htmlFor="rollover-sprint">Destination sprint</Label>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger id="rollover-sprint">
                <SelectValue placeholder="Select a planned sprint" />
              </SelectTrigger>
              <SelectContent>
                {options.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {targets.isLoading && <p role="status">Loading planned sprints…</p>}
            {targets.isError && (
              <p role="alert">
                {targets.error.message}{' '}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void targets.refetch()}
                >
                  Retry
                </Button>
              </p>
            )}
            {targets.isSuccess && !options.length && (
              <p className="text-sm text-muted-foreground">
                Create a sprint with a later start date, or remove unfinished
                stories from this sprint to return them to the backlog.
              </p>
            )}
            {targets.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                disabled={targets.isFetchingNextPage}
                onClick={() => void targets.fetchNextPage()}
              >
                Load more destinations
              </Button>
            )}
          </div>
        )}
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error.message}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setOpen(false)}
          >
            Keep active
          </Button>
          <Button
            disabled={
              mutation.isPending ||
              (unfinished > 0 && !options.some((item) => item.id === target))
            }
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Completing…' : 'Complete sprint'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Displays live progress or the frozen result and offers the next lifecycle action. */
function goalText(node: JSONContent): string {
  return (
    node.text ??
    node.content?.map(goalText).join(node.type === 'doc' ? '\n' : '') ??
    ''
  )
}

export function SprintProgress({
  workspaceId,
  teamId,
  sprint,
  canManage,
}: {
  workspaceId: string
  teamId: string
  sprint: Sprint
  canManage: boolean
}) {
  const client = useQueryClient()
  const [goal, setGoal] = useState('')
  const summary = useQuery({
    queryKey: [...sprintPlanningKey(workspaceId, teamId), 'summary', sprint.id],
    queryFn: ({ signal }) => getSprintSummary(teamId, sprint.id, signal),
  })
  const start = useMutation({
    mutationFn: () =>
      startSprint(teamId, sprint.id, sprint.goal ? undefined : goal.trim()),
    onSuccess: () => invalidateSprintPlanning(client, workspaceId, teamId),
  })
  const outcome = summary.data?.live ?? summary.data?.outcome
  const frozen = !!summary.data?.outcome
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {sprint.name}
          <Badge variant="secondary" className="capitalize">
            {sprint.status}
          </Badge>
        </CardTitle>
        {sprint.goal && <p className="text-sm">{goalText(sprint.goal)}</p>}
        <p className="text-sm text-muted-foreground">
          {new Date(sprint.startDate).toLocaleDateString()} –{' '}
          {new Date(sprint.endDate).toLocaleDateString()}
        </p>
      </CardHeader>
      <CardContent className="grid gap-4">
        {summary.isPending && <p role="status">Loading progress…</p>}
        {summary.isError && (
          <p role="alert">
            {summary.error.message}{' '}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void summary.refetch()}
            >
              Retry
            </Button>
          </p>
        )}
        {outcome && (
          <dl
            aria-label={frozen ? 'Final outcome' : 'Sprint progress'}
            className="flex flex-wrap gap-x-8 gap-y-3"
          >
            {Object.entries({
              'Items in scope': outcome.scope.items,
              Completed: outcome.completed.items,
              'Completed points': outcome.completed.points,
              ...(summary.data?.commitment && {
                'Committed points': summary.data.commitment.points,
              }),
              ...(frozen && {
                'Rolled over': outcome.rolledOver.items,
                Cancelled: outcome.cancelled.items,
              }),
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {canManage && sprint.status === 'planned' && (
          <form
            className="grid justify-items-start gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              start.mutate()
            }}
          >
            {!sprint.goal && (
              <>
                <Label htmlFor="start-sprint-goal">Sprint goal</Label>
                <Input
                  id="start-sprint-goal"
                  value={goal}
                  onChange={(event) => setGoal(event.target.value)}
                  required
                  maxLength={500}
                />
              </>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={start.isPending || !(sprint.goal || goal.trim())}
            >
              {start.isPending ? 'Starting…' : 'Start sprint'}
            </Button>
            {start.isError && (
              <p role="alert" className="text-sm text-destructive">
                {start.error.message}
              </p>
            )}
          </form>
        )}
        {canManage &&
          sprint.status === 'active' &&
          summary.data?.live &&
          outcome && (
            <div>
              <CloseSprintDialog
                {...{ workspaceId, teamId, sprint }}
                unfinished={
                  outcome.scope.items -
                  outcome.completed.items -
                  outcome.cancelled.items
                }
              />
            </div>
          )}
      </CardContent>
    </Card>
  )
}
