'use client'

import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/shared/ui/button'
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
import { createSprint } from '../api/sprint-planning.api'

/** Captures the sprint goal and dates before opening it for planning. */
export function CreateSprintDialog({
  teamKey,
  onCreated,
}: {
  teamKey: string
  onCreated: (id: string) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState('')
  const mutation = useMutation({
    mutationFn: createSprint,
    onSuccess: async (sprint) => {
      await onCreated(sprint.id)
      setOpen(false)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    mutation.mutate({
      teamKey,
      name: String(values.get('name')).trim(),
      goal: String(values.get('goal')).trim(),
      startDate: new Date(start + 'T00:00:00').toISOString(),
      endDate: new Date(
        String(values.get('end')) + 'T23:59:59.999'
      ).toISOString(),
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) return
        setOpen(next)
        if (next) {
          setStart('')
          mutation.reset()
        }
      }}
    >
      <DialogTrigger render={<Button size="sm">Create sprint</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create sprint</DialogTitle>
          <DialogDescription>
            Set a goal and a date range for this team.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="sprint-name">Name</Label>
            <Input
              id="sprint-name"
              name="name"
              required
              maxLength={120}
              pattern=".*\S.*"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sprint-goal">Goal</Label>
            <Input
              id="sprint-goal"
              name="goal"
              required
              maxLength={500}
              pattern=".*\S.*"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="sprint-start">Start date</Label>
              <Input
                id="sprint-start"
                type="date"
                required
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sprint-end">End date</Label>
              <Input
                id="sprint-end"
                type="date"
                name="end"
                min={start}
                required
              />
            </div>
          </div>
          {mutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {mutation.error.message}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating…' : 'Create sprint'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
