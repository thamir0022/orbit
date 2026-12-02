'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { format, parseISO } from 'date-fns'
import { MoreHorizontal, Trash2 } from 'lucide-react'
import type { Sprint } from '@/entities/sprint'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { SprintContentEditor } from '@/entities/sprint/ui/sprint-content-editor'
import { sprintContentField } from '@/entities/sprint/model/sprint-content'
import { DateField } from '@/shared/ui/date-field'
import { Field, FieldLabel, FieldError } from '@/shared/ui/field'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/shared/ui/dropdown-menu'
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
import { useSprintMutations } from '../model/use-sprint-mutations'
const schema = z
  .object({
    name: z.string().trim().min(1).max(120),
    goal: sprintContentField(500),
    description: sprintContentField(5000),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
  })
  .refine((v) => v.endDate >= v.startDate, {
    path: ['endDate'],
    message: 'End date must not precede start date.',
  })
/** Edits planned sprint metadata and confirms planned-sprint deletion. */
export function SprintEditor({
  sprint,
  workspaceId,
  teamId,
  listPath,
}: {
  sprint: Sprint
  workspaceId: string
  teamId: string
  listPath: string
}) {
  const router = useRouter()
  const [confirm, setConfirm] = useState(false)
  const { update, remove } = useSprintMutations(workspaceId, teamId, sprint.id)
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: sprint.name,
      goal: sprint.goal ?? null,
      description: sprint.description ?? null,
      startDate: format(parseISO(sprint.startDate), 'yyyy-MM-dd'),
      endDate: format(parseISO(sprint.endDate), 'yyyy-MM-dd'),
    },
  })
  const editable = sprint.status === 'planned'
  const busy = update.isPending || remove.isPending
  const save = form.handleSubmit(async (v) => {
    try {
      await update.mutateAsync({
        ...v,
        startDate: form.formState.dirtyFields.startDate
          ? new Date(v.startDate + 'T00:00:00').toISOString()
          : undefined,
        endDate: form.formState.dirtyFields.endDate
          ? new Date(v.endDate + 'T23:59:59.999').toISOString()
          : undefined,
      })
      form.reset(v)
    } catch {
      /* Error rendered below. */
    }
  })
  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Sprint details</h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Sprint actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              disabled={!editable || busy}
              variant="destructive"
              onSelect={() => setConfirm(true)}
            >
              <Trash2 />
              Delete sprint
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {!editable && (
        <p className="text-sm text-muted-foreground">
          Only planned sprints can be edited or deleted.
        </p>
      )}
      <form onSubmit={save} className="space-y-4" aria-busy={busy}>
        <fieldset disabled={!editable || busy} className="space-y-4">
          <Field>
            <FieldLabel htmlFor="sprint-name">Name</FieldLabel>
            <Input
              id="sprint-name"
              {...form.register('name')}
              aria-invalid={Boolean(form.formState.errors.name)}
            />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>
          {(['goal', 'description'] as const).map((name) => (
            <Controller
              key={name}
              name={name}
              control={form.control}
              render={({ field, fieldState }) => {
                const id = 'sprint-' + name
                const label = name === 'goal' ? 'Goal' : 'Description'
                return (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={id}>{label}</FieldLabel>
                    <SprintContentEditor
                      id={id}
                      label={label}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={!editable || busy}
                      invalid={fieldState.invalid}
                    />
                    <FieldError
                      id={id + '-error'}
                      errors={[fieldState.error]}
                    />
                  </Field>
                )
              }}
            />
          ))}
          <div className="flex flex-wrap gap-4">
            {(['startDate', 'endDate'] as const).map((name) => (
              <Field key={name} className="w-auto">
                <FieldLabel htmlFor={name}>
                  {name === 'startDate' ? 'Start date' : 'End date'}
                </FieldLabel>
                <Controller
                  name={name}
                  control={form.control}
                  render={({ field }) => (
                    <DateField
                      id={name}
                      label={name === 'startDate' ? 'Start date' : 'End date'}
                      value={field.value}
                      onChange={field.onChange}
                      invalid={Boolean(form.formState.errors[name])}
                    />
                  )}
                />
                <FieldError errors={[form.formState.errors[name]]} />
              </Field>
            ))}
          </div>
          {editable && (
            <Button type="submit" disabled={!form.formState.isDirty}>
              {update.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          )}
        </fieldset>
        {update.isError && <p role="alert">{update.error.message}</p>}
        {update.isSuccess && !form.formState.isDirty && (
          <p role="status" className="text-sm text-muted-foreground">
            Changes saved.
          </p>
        )}
      </form>
      <AlertDialog
        open={confirm}
        onOpenChange={(v) => {
          if (!busy) setConfirm(v)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{sprint.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the planned sprint and detaches its work items. This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {remove.isError && <p role="alert">{remove.error.message}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={async (e) => {
                e.preventDefault()
                try {
                  await remove.mutateAsync()
                  router.replace(listPath)
                } catch {
                  /* Error remains in dialog. */
                }
              }}
            >
              Delete sprint
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
