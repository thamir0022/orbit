'use client'

import { useQuery } from '@tanstack/react-query'
import type { StoryDetail } from '@/entities/story/api/story-detail.api'
import { getActiveWorkspaceMemberSummaries } from '@/entities/workspace/api/workspace-member-summaries.api'
import { useWorkspace } from '@/entities/workspace/model/workspace.store'
import { Button } from '@/shared/ui/button'
import { Field, FieldLabel } from '@/shared/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'

/** Offers active workspace members and preserves the label of a former assignee. */
export function StoryAssigneeField({
  id,
  value,
  current,
  onChange,
}: {
  id: string
  value: string | null
  current?: StoryDetail['assignee']
  onChange: (userId: string | null) => void
}) {
  const workspace = useWorkspace()
  const members = useQuery({
    queryKey: ['workspace-member-summaries', workspace?.id, 'active'],
    queryFn: ({ signal }) => getActiveWorkspaceMemberSummaries(signal),
    enabled: Boolean(workspace?.id),
  })
  const options = members.data ?? []
  return (
    <Field>
      <FieldLabel htmlFor={id}>Assignee</FieldLabel>
      <Select
        value={value ?? 'unassigned'}
        onValueChange={(selection) =>
          onChange(selection === 'unassigned' ? null : selection)
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="unassigned">Unassigned</SelectItem>
          {current && !options.some((member) => member.id === current.id) && (
            <SelectItem value={current.id} disabled>
              {current.displayName}
            </SelectItem>
          )}
          {options.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {member.displayName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {members.isLoading && <p role="status">Loading assignees…</p>}
      {members.isError && (
        <div className="flex items-center gap-2 text-sm">
          <span role="alert">Unable to load assignees.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void members.refetch()}
          >
            Try again
          </Button>
        </div>
      )}
    </Field>
  )
}
