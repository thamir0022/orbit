'use client'

import { useQuery } from '@tanstack/react-query'
import { getWorkspaceMemberSummaries } from '@/entities/workspace/api/workspace-member-summaries.api'
import { useWorkspace } from '@/entities/workspace/model/workspace.store'
import { getInitials } from '@/shared/lib/get-initials'
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar'
import { Button } from '@/shared/ui/button'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from '@/shared/ui/combobox'
import type { ProjectLead } from '../model/project.types'

const noLead: ProjectLead = { id: '', displayName: 'No lead' }

function LeadAvatar({ member }: { member: ProjectLead }) {
  return (
    <Avatar size="sm">
      {member.avatarUrl && <AvatarImage src={member.avatarUrl} alt="" />}
      <AvatarFallback>{getInitials(member.displayName) || '?'}</AvatarFallback>
    </Avatar>
  )
}

interface ProjectLeadFieldProps {
  id: string
  value?: string | null
  currentLead?: ProjectLead | null
  disabled?: boolean
  onChange: (value: string | null) => void
}

export function ProjectLeadField({
  id,
  value,
  currentLead,
  disabled,
  onChange,
}: ProjectLeadFieldProps) {
  const workspace = useWorkspace()
  const members = useQuery({
    queryKey: ['workspace-member-summaries', workspace?.id],
    queryFn: getWorkspaceMemberSummaries,
    enabled: Boolean(workspace?.id),
  })
  const options = [noLead, ...(members.data ?? [])]
  const selected =
    options.find((member) => member.id === value) ??
    (currentLead?.id === value ? currentLead : null) ??
    noLead

  return (
    <div>
      <Combobox
        items={options}
        value={selected}
        disabled={disabled || !members.data}
        isItemEqualToValue={(member, lead) => member.id === lead.id}
        itemToStringValue={(member) => member.displayName}
        onValueChange={(member) => {
          if (member && member.id !== (value ?? '')) onChange(member.id || null)
        }}
      >
        <ComboboxTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full font-normal"
              aria-label={`Project lead: ${selected.displayName}`}
            />
          }
        >
          {selected.id && <LeadAvatar member={selected} />}
          <span className="max-w-36 truncate">{selected.displayName}</span>
        </ComboboxTrigger>
        <ComboboxContent className="w-64">
          <ComboboxInput
            placeholder="Search workspace members"
            aria-label="Search workspace members"
            showTrigger={false}
          />
          <ComboboxEmpty>No workspace members found.</ComboboxEmpty>
          <ComboboxList className="max-h-60 overflow-y-auto">
            {(member) => (
              <ComboboxItem key={member.id} value={member}>
                {member.id && <LeadAvatar member={member} />}
                {member.displayName}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {members.isError && (
        <p role="alert" className="text-xs text-destructive">
          Unable to load workspace members.
        </p>
      )}
    </div>
  )
}
