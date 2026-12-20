'use client'

import { useId, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/ui/field'
import { DateField } from '@/shared/ui/date-field'
import { Input } from '@/shared/ui/input'
import { SprintContentEditor } from '@/entities/sprint/ui/sprint-content-editor'
import { cn } from '@/shared/lib/utils'
import {
  CreateSprintSchema,
  type CreateSprintFormValues,
} from '../model/create-sprint.schema'
import { useCreateSprintMutation } from '../model/use-create-sprint.mutation'

interface CreateSprintDialogProps {
  readonly workspaceId: string
  readonly teamId: string
  readonly teamKey: string
  readonly onCreated?: () => void
}

/** Plans a sprint with accessible validation and recoverable server errors. */
export function CreateSprintDialog({
  workspaceId,
  teamId,
  teamKey,
  onCreated,
}: CreateSprintDialogProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const mutation = useCreateSprintMutation(workspaceId, teamId)
  const form = useForm<CreateSprintFormValues>({
    resolver: zodResolver(CreateSprintSchema),
    defaultValues: {
      name: '',
      goal: null,
      description: null,
      startDate: '',
      endDate: '',
    },
  })
  const { errors } = form.formState

  const handleOpenChange = (value: boolean) => {
    if (mutation.isPending) return
    setOpen(value)
    if (!value) {
      form.reset()
      mutation.reset()
    }
  }

  const handleCreate = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        teamKey,
        name: values.name || undefined,
        goal: values.goal ?? undefined,
        description: values.description ?? undefined,
        startDate: new Date(`${values.startDate}T00:00:00`).toISOString(),
        endDate: new Date(`${values.endDate}T23:59:59.999`).toISOString(),
      })
      setOpen(false)
      form.reset()
      onCreated?.()
      toast.success('Sprint created')
    } catch {
      /* The mutation error stays visible in the dialog. */
    }
  })

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            className="h-7 rounded-md px-2.5 text-xs shadow-none"
          />
        }
      >
        <Plus aria-hidden="true" />
        New sprint
      </DialogTrigger>
      <DialogContent
        className={cn('max-h-[85dvh] overflow-y-auto', 'rounded-xl')}
      >
        <DialogHeader>
          <DialogTitle>New sprint</DialogTitle>
          <DialogDescription>
            Set a time frame and a clear goal for your team.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-6"
          aria-busy={mutation.isPending}
        >
          <FieldGroup>
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
              <Input
                id={`${id}-name`}
                {...form.register('name')}
                placeholder="Defaults to Sprint and its number"
                maxLength={120}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${id}-name-error` : undefined}
              />
              <FieldError id={`${id}-name-error`} errors={[errors.name]} />
            </Field>
            {(['goal', 'description'] as const).map((name) => (
              <Controller
                key={name}
                name={name}
                control={form.control}
                render={({ field, fieldState }) => {
                  const label = name === 'goal' ? 'Goal' : 'Description'
                  const fieldId = id + '-' + name
                  return (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={fieldId}>
                        {label}{' '}
                        <span className="text-muted-foreground">
                          (optional)
                        </span>
                      </FieldLabel>
                      <SprintContentEditor
                        id={fieldId}
                        label={label}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={mutation.isPending}
                        invalid={fieldState.invalid}
                      />
                      <FieldError
                        id={fieldId + '-error'}
                        errors={[fieldState.error]}
                      />
                    </Field>
                  )
                }}
              />
            ))}
            <div className={cn('grid gap-4', 'sm:grid-cols-2')}>
              {(['startDate', 'endDate'] as const).map((name) => (
                <Field key={name} data-invalid={Boolean(errors[name])}>
                  <FieldLabel htmlFor={`${id}-${name}`}>
                    {name === 'startDate' ? 'Start date' : 'End date'}
                  </FieldLabel>
                  <Controller
                    name={name}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <DateField
                        id={`${id}-${name}`}
                        label={name === 'startDate' ? 'Start date' : 'End date'}
                        value={field.value}
                        onChange={field.onChange}
                        invalid={fieldState.invalid}
                      />
                    )}
                  />
                  <FieldError
                    id={`${id}-${name}-error`}
                    errors={[errors[name]]}
                  />
                </Field>
              ))}
            </div>
          </FieldGroup>
          {mutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {mutation.error.message ||
                'Unable to create sprint. Please try again.'}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating…' : 'Create sprint'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
