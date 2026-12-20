'use client'

import { useState } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  invalidateSprintPlanning,
  teamSprintOptions,
} from '../api/sprint-planning.api'
import { CreateSprintDialog } from './create-sprint-dialog'
import { SprintProgress } from './sprint-progress'
import { SprintScope } from './sprint-scope'
import { SprintMeetingActions } from '@/features/sprint-meetings/ui/sprint-meeting-actions'

interface SprintPlanningProps {
  workspaceId: string
  workspaceSlug: string
  teamId: string
  teamKey: string
}

/** Connects team sprint selection, lifecycle actions, history and backlog planning. */
export function SprintPlanning(props: SprintPlanningProps) {
  const { workspaceId, teamId, teamKey } = props
  const client = useQueryClient()
  const [selectedId, setSelectedId] = useState('')
  const list = useInfiniteQuery(teamSprintOptions(workspaceId, teamId))
  const firstPage = list.data?.pages[0]
  const sprints = list.data?.pages.flatMap((page) => page.sprints) ?? []
  const sprint =
    sprints.find((item) => item.id === selectedId) ??
    sprints.find((item) => item.status === 'active') ??
    sprints[0]

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Sprint planning</h2>
        {firstPage?.canManage && (
          <CreateSprintDialog
            teamKey={teamKey}
            onCreated={async (id) => {
              await invalidateSprintPlanning(client, workspaceId, teamId)
              setSelectedId(id)
            }}
          />
        )}
      </header>
      {list.isPending && <p role="status">Loading sprints…</p>}
      {list.isError && (
        <p role="alert">
          {list.error.message}{' '}
          <Button variant="ghost" size="sm" onClick={() => void list.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {firstPage && (
        <>
          {sprint ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor="team-sprint">Sprint</Label>
                <Select value={sprint.id} onValueChange={setSelectedId}>
                  <SelectTrigger id="team-sprint" className="max-w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sprints.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} · {item.status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {list.hasNextPage && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void list.fetchNextPage()}
                    disabled={list.isFetchingNextPage}
                  >
                    Load older sprints
                  </Button>
                )}
              </div>
              <SprintMeetingActions
                key={sprint.id}
                {...props}
                sprintId={sprint.id}
              />
              <SprintProgress
                key={sprint.id}
                workspaceId={workspaceId}
                teamId={teamId}
                sprint={sprint}
                canManage={firstPage.canManage}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              This team has no sprints yet.
            </p>
          )}
          <SprintScope
            key={sprint?.id ?? teamId}
            {...props}
            canEditScope={firstPage.canEditScope}
            sprintId={sprint?.id ?? null}
            sprintStatus={sprint?.status ?? null}
          />
        </>
      )}
    </div>
  )
}
