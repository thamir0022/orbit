'use client'

import { useTeamsQuery } from '../queries/use-teams-query'
import type { TeamSummary } from '../model/team.types'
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
  ComboboxValue,
} from '@/shared/ui/combobox'

interface TeamPickerProps {
  teamKey: string
  teamName: string
  onTeamChange: (team: TeamSummary | null) => void
}

export function TeamPicker({
  teamKey,
  teamName,
  onTeamChange,
}: TeamPickerProps) {
  const teamsQuery = useTeamsQuery()
  const teams = teamsQuery.data ?? []
  return (
    <Combobox
      items={teams}
      value={teams.find((team) => team.key === teamKey) ?? null}
      onValueChange={onTeamChange}
      itemToStringValue={(team) => team.name}
    >
      <ComboboxTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 max-w-full justify-start gap-2 px-2 text-muted-foreground"
            aria-label={`Select team: ${teamName}`}
            aria-busy={teamsQuery.isPending}
          >
            <ComboboxValue placeholder="Select a team">
              <span className="truncate">{teamName}</span>
            </ComboboxValue>
          </Button>
        }
      />

      <ComboboxContent align="start" side="bottom" className="w-72">
        <div className="p-2">
          <ComboboxInput
            placeholder="Search teams..."
            showTrigger={false}
            showClear
            className="h-8"
            autoComplete="off"
            aria-label="Search workspace teams"
          />
        </div>
        <ComboboxEmpty>No teams found.</ComboboxEmpty>
        <ComboboxList className="max-h-60 overflow-y-auto">
          {(team) => (
            <ComboboxItem key={team.key} value={team}>
              <Avatar aria-hidden="true" className="size-6">
                <AvatarImage src={team.avatarUrl} alt="" />
                <AvatarFallback className="text-[10px]">
                  {getInitials(team.name) ?? 'TM'}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{team.name}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
