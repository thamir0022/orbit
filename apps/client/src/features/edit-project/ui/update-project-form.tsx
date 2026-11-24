'use client'
import { useEffect, useId, useMemo, useRef } from 'react'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  CircleDashed,
  CircleGauge,
  EllipsisVertical,
  MoveRight,
  Settings2,
  Target,
} from 'lucide-react'
import Link from 'next/link'
import { BackButton } from '@/shared/ui/back-button'
import { usePathname } from 'next/navigation'
import { Controller, useForm, useWatch } from 'react-hook-form'

import { ProjectLeadField } from '@/entities/project/ui/project-lead-field'
import { useWorkspace } from '@/entities/workspace/model/workspace.store'
import type { Project } from '@/entities/project/model/project.types'
import {
  ProjectPriority,
  ProjectStage,
  ProjectStatus,
  ProjectType,
} from '@/entities/project/model/project.types'

import { formatDate } from '@/shared/lib/format-date'
import { getInitials } from '@/shared/lib/get-initials'

import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/shared/ui/card'
import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { SearchableSelect } from '@/shared/ui/searchable-select'
import { Input } from '@/shared/ui/input'
import { ScrollArea } from '@/shared/ui/scroll-area'
import { Spinner } from '@/shared/ui/spinner'
import { ProjectDescriptionEditor } from '@/entities/project/ui/project-description-editor'

import { useUpdateProjectMutation } from '../model/use-update-project.mutation'

import {
  UpdateProjectSchema,
  type UpdateProjectFormValues,
} from '../model/update-project.schema'

import {
  buildFieldUpdateInput,
  getProjectOverviewPath,
  getProjectUserStoriesPath,
  getUpdateProjectDefaultValues,
} from '../lib/update-project.utils'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

import { DeleteProjectButton } from '@/features/delete-project'
import { AttachmentList } from '@/features/file/ui/attachment-list'
import { CommentDiscussion } from '@/features/comment-discussion'
import { useUser } from '@/entities/user/model/user.store'

import { ProjectDateField } from './project-date-field'

interface UpdateProjectFormProps {
  readonly project: Project
}

const projectProperties = [
  {
    name: 'type',
    label: 'Type',
    options: Object.values(ProjectType),
    icon: Settings2,
  },
  {
    name: 'status',
    label: 'Status',
    options: Object.values(ProjectStatus),
    icon: CircleDashed,
  },
  {
    name: 'stage',
    label: 'Stage',
    options: Object.values(ProjectStage),
    icon: Target,
  },
  {
    name: 'priority',
    label: 'Priority',
    options: Object.values(ProjectPriority),
    icon: CircleGauge,
  },
] as const

export const UpdateProjectForm = ({ project }: UpdateProjectFormProps) => {
  const workspace = useWorkspace()
  const user = useUser()
  const updateProject = useUpdateProjectMutation()
  const pathname = usePathname()
  const leadId = useId()
  const defaultValues = useMemo(
    () => getUpdateProjectDefaultValues(project),
    [project]
  )
  const lastSavedValuesRef = useRef<UpdateProjectFormValues>(defaultValues)
  const form = useForm<UpdateProjectFormValues>({
    resolver: zodResolver(UpdateProjectSchema),
    defaultValues,
    mode: 'onChange',
  })
  const {
    control,
    reset,
    getValues,
    setError,
    setValue,
    clearErrors,
    trigger,
    formState: { errors },
  } = form
  useEffect(() => {
    reset(defaultValues)
    lastSavedValuesRef.current = defaultValues
  }, [defaultValues, reset])
  const overviewPath = workspace?.slug
    ? getProjectOverviewPath(workspace.slug, project.key)
    : '#'
  const userStoriesPath = workspace?.slug
    ? getProjectUserStoriesPath(workspace.slug, project.key)
    : '#'
  const isOverviewActive =
    pathname === overviewPath || pathname.endsWith('/overview')
  const isUserStoriesActive =
    pathname === userStoriesPath || pathname.endsWith('/user-stories')
  const saveField = async (
    field: keyof UpdateProjectFormValues,
    value: UpdateProjectFormValues[keyof UpdateProjectFormValues]
  ) => {
    clearErrors('root.serverError')
    if (!workspace?.id) {
      setError('root.serverError', {
        message:
          'Workspace context is unavailable. Please refresh and try again.',
      })
      return
    }
    const input = buildFieldUpdateInput(field, value, workspace.id, project.key)
    try {
      await updateProject.mutateAsync(input)
      const currentValues = getValues()
      const normalizedValue = field === 'name' ? String(value).trim() : value
      const nextValues = {
        ...currentValues,
        [field]: normalizedValue,
      } as UpdateProjectFormValues
      lastSavedValuesRef.current = nextValues
      reset(nextValues)
    } catch (error) {
      if (field === 'leadId')
        setValue('leadId', lastSavedValuesRef.current.leadId)
      setError('root.serverError', {
        message:
          error instanceof Error
            ? error.message
            : 'Failed to update the project.',
      })
    }
  }
  const handleNameBlur = async (value: string) => {
    const field = 'name'
    const isValid = await trigger(field)
    if (!isValid) {
      return
    }
    const normalizedValue = value.trim()
    const lastSavedValue = lastSavedValuesRef.current[field].trim()
    if (normalizedValue === lastSavedValue) {
      return
    }
    await saveField(field, normalizedValue)
  }
  const handlePropertyChange = async (
    field: 'type' | 'stage' | 'priority' | 'status' | 'leadId',
    value:
      | ProjectType
      | ProjectStage
      | ProjectPriority
      | ProjectStatus
      | string
      | null
  ) => {
    const isValid = await trigger(field)
    if (!isValid) {
      return
    }
    await saveField(field, value)
  }
  const handleDateChange = async (
    field: 'startDate' | 'targetEndDate',
    value: string
  ) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldValidate: true,
    })
    const isValid = await trigger(field)
    if (!isValid) {
      return
    }
    await saveField(field, value)
  }
  const serverError = errors.root?.serverError
  const startDate = useWatch({
    control,
    name: 'startDate',
  })
  const targetEndDate = useWatch({
    control,
    name: 'targetEndDate',
  })
  const startDateId = useId()
  const targetEndDateId = useId()
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Project navigation */}
      <div className="mb-4 shrink-0">
        <div>
          <BackButton
            title="Projects"
            fallbackHref={
              workspace?.slug ? `/${workspace.slug}/projects` : undefined
            }
          />
        </div>
        {/* Project sections */}
        <nav
          aria-label="Project navigation"
          className="mt-3 flex items-center gap-1"
        >
          <Button
            asChild
            variant={isOverviewActive ? 'secondary' : 'ghost'}
            size="sm"
            className="h-8 rounded-full px-3"
            aria-current={isOverviewActive ? 'page' : undefined}
          >
            <Link href={overviewPath}>Overview</Link>
          </Button>
          <Button
            asChild
            variant={isUserStoriesActive ? 'secondary' : 'ghost'}
            size="sm"
            className="h-8 rounded-full px-3"
            aria-current={isUserStoriesActive ? 'page' : undefined}
          >
            <Link href={userStoriesPath}>Stories</Link>
          </Button>
          <div className="ml-auto flex items-center gap-2">
            {updateProject.isPending && (
              <span
                className="flex items-center gap-1.5 text-xs"
                aria-live="polite"
              >
                <Spinner className="size-3" aria-hidden="true" />
                Saving…
              </span>
            )}
          </div>
        </nav>
      </div>
      <section aria-label="Project overview" className="min-h-0 min-w-0 flex-1">
        <Card className="h-full w-full gap-0 rounded-2xl py-0 shadow-sm">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-(--card-spacing) py-(--card-spacing)">
              <CardHeader>
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar className="size-16 shrink-0">
                    <AvatarImage
                      src={project.avatarUrl || undefined}
                      alt={project.name}
                    />
                    <AvatarFallback className="text-lg font-medium">
                      {getInitials(project.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <Controller
                      name="name"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Field
                          data-invalid={fieldState.invalid}
                          className="gap-1"
                        >
                          <FieldLabel className="sr-only">
                            Project name
                          </FieldLabel>
                          <Input
                            {...field}
                            id="project-name"
                            aria-invalid={fieldState.invalid}
                            aria-describedby={
                              fieldState.invalid
                                ? 'project-name-error'
                                : undefined
                            }
                            onBlur={(event) => {
                              field.onBlur()
                              void handleNameBlur(event.currentTarget.value)
                            }}
                            className="text-2xl! font-semibold! focus-visible:ring-0 max-w-full w-fit! field-sizing-content border-none! bg-transparent!"
                          />
                          {fieldState.invalid && (
                            <FieldError
                              id="project-name-error"
                              errors={[fieldState.error]}
                            />
                          )}
                        </Field>
                      )}
                    />
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Project actions"
                      >
                        <EllipsisVertical aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <DeleteProjectButton
                          projectKey={project.key}
                          projectName={project.name}
                        />
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {/* Properties */}
                <section
                  aria-label="Project properties"
                  className="flex flex-wrap items-center gap-2"
                >
                  <h2 className="mr-1 text-sm font-medium">Properties</h2>
                  {projectProperties.map(
                    ({ name, label, options, icon: Icon }) => (
                      <Controller
                        key={name}
                        name={name}
                        control={control}
                        render={({ field, fieldState }) => (
                          <SearchableSelect<string>
                            id={'project-' + name}
                            label={label}
                            options={options}
                            value={field.value ?? project[name]}
                            placeholder={'Select ' + label.toLowerCase()}
                            invalid={fieldState.invalid}
                            side="bottom"
                            icon={
                              <Icon className="size-3.5" aria-hidden="true" />
                            }
                            onChange={(value) => {
                              field.onChange(value)
                              void handlePropertyChange(name, value)
                            }}
                          />
                        )}
                      />
                    )
                  )}
                  <Controller
                    name="leadId"
                    control={control}
                    render={({ field }) => (
                      <ProjectLeadField
                        id={leadId}
                        value={field.value}
                        currentLead={project.lead}
                        disabled={updateProject.isPending}
                        onChange={(value) => {
                          field.onChange(value)
                          void handlePropertyChange('leadId', value)
                        }}
                      />
                    )}
                  />
                  <div className="flex gap-2 items-center">
                    <Controller
                      name="startDate"
                      control={control}
                      render={({ field, fieldState }) => (
                        <ProjectDateField
                          id={startDateId}
                          label="Start"
                          value={field.value}
                          invalid={fieldState.invalid}
                          maxDate={targetEndDate}
                          onChange={(value) => {
                            void handleDateChange('startDate', value)
                          }}
                        />
                      )}
                    />
                    <MoveRight size={15} />
                    <Controller
                      name="targetEndDate"
                      control={control}
                      render={({ field, fieldState }) => (
                        <ProjectDateField
                          id={targetEndDateId}
                          label="Target"
                          value={field.value}
                          invalid={fieldState.invalid}
                          minDate={startDate}
                          onChange={(value) => {
                            void handleDateChange('targetEndDate', value)
                          }}
                        />
                      )}
                    />
                  </div>
                </section>
                <AttachmentList targetType="project" targetId={project.id} />
                {/* Description */}
                <ProjectDescriptionEditor
                  workspaceId={workspace?.id ?? ''}
                  value={project.descriptionContent}
                  onSave={async (descriptionContent) => {
                    await updateProject.mutateAsync({
                      workspaceId: workspace?.id ?? '',
                      key: project.key,
                      descriptionContent,
                    })
                  }}
                />
                {/* Comments */}
                {workspace && user && (
                  <CommentDiscussion
                    workspaceId={workspace.id}
                    currentUserId={user.id}
                    target={{ type: 'project', id: project.id }}
                  />
                )}
              </CardContent>
            </div>
          </ScrollArea>
          <CardFooter className="shrink-0 flex-col items-stretch border-t pb-(--card-spacing)">
            <div className="flex w-full items-center justify-between gap-6 text-xs">
              {/* Created */}
              <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1">
                <span>Created by</span>
                <div className="flex items-center gap-1">
                  <Avatar className="size-5 shrink-0">
                    <AvatarImage
                      src={project.createdBy.avatarUrl ?? undefined}
                      alt=""
                    />
                    <AvatarFallback className="text-[9px]">
                      {getInitials(project.createdBy.displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">
                    {project.createdBy.displayName}
                  </span>
                </div>
                <span>at</span>
                <time dateTime={project.createdAt}>
                  {formatDate(project.createdAt)}
                </time>
              </div>
              {/* Last updated */}
              <div className="shrink-0 text-right">
                <span>Last updated at </span>
                <time dateTime={project.updatedAt} className="font-medium">
                  {formatDate(project.updatedAt)}
                </time>
              </div>
            </div>
            {serverError && (
              <Alert variant="destructive" className="mt-4">
                <AlertTitle>Unable to save changes</AlertTitle>
                <AlertDescription>{serverError.message}</AlertDescription>
              </Alert>
            )}
          </CardFooter>
        </Card>
      </section>
    </div>
  )
}
