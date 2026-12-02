'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSprintQuery } from '@/entities/sprint/queries/use-sprint.query'
import { SprintEditor } from '@/features/edit-sprint/ui/sprint-editor'
import { useTeamRoute } from '@/widgets/team-route'
import { SprintHeader } from '@/widgets/sprint-browser/ui/sprint-header'
import { SprintGraphs } from '@/widgets/sprint-browser/ui/sprint-graphs'
import { SprintStories } from '@/widgets/sprint-browser/ui/sprint-stories'
import { sprintStatusLabels } from '@/entities/sprint'
import { Button } from '@/shared/ui/button'
import { ScrollArea } from '@/shared/ui/scroll-area'

export function SprintDetailsPage({
  reference,
}: {
  reference: number | string
}) {
  const route = useTeamRoute()
  const router = useRouter()
  const teamId = route.team?.id ?? ''
  const workspaceId = route.workspaceId ?? ''
  const teamPath = `/${route.workspaceSlug}/teams/${route.teamKey}`
  const listPath = `${teamPath}/sprints`
  const query = useSprintQuery(workspaceId, teamId, reference)
  const sprint = query.data
  useEffect(() => {
    if (typeof reference === 'string' && sprint?.number)
      router.replace(`${listPath}/${sprint.number}`)
  }, [reference, sprint?.number, router, listPath])
  return (
    <main className="flex h-full min-h-0 min-w-0 w-full flex-col">
      <SprintHeader />
      {route.isTeamError || route.isWorkspaceMismatch ? (
        <p role="alert" className="p-4">
          This team could not be loaded.
        </p>
      ) : query.isError ? (
        <div role="alert" className="p-4">
          Unable to load sprint.{' '}
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : !sprint ? (
        <p role="status" className="p-4">
          Loading sprint…
        </p>
      ) : (
        <div className="min-h-0 overflow-y-auto lg:flex lg:flex-1 lg:flex-col">
          <header className="flex flex-wrap items-center gap-3 border-b px-4 py-5 sm:px-6">
            <h2 className="min-w-0 break-words text-xl">{sprint.name}</h2>
            <span className="text-xs text-muted-foreground">
              {sprintStatusLabels[sprint.status]}
            </span>
          </header>
          <div className="grid min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
            <div className="min-w-0 lg:overflow-y-auto">
              <SprintStories
                key={sprint.id}
                sprintId={sprint.id}
                teamId={teamId}
                workspaceId={workspaceId}
                storiesPath={`${teamPath}/stories`}
              />
            </div>
            <aside
              aria-label="Sprint details"
              className="min-h-0 min-w-0 border-t lg:border-l lg:border-t-0"
            >
              <ScrollArea className="lg:h-full">
                <div className="space-y-6 p-4 sm:p-6">
                  <SprintGraphs
                    sprint={sprint}
                    teamId={teamId}
                    workspaceId={workspaceId}
                  />
                  <SprintEditor
                    key={sprint.id}
                    sprint={sprint}
                    teamId={teamId}
                    workspaceId={workspaceId}
                    listPath={listPath}
                  />
                </div>
              </ScrollArea>
            </aside>
          </div>
        </div>
      )}
    </main>
  )
}
