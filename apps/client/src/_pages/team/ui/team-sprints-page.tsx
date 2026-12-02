'use client'
import { SprintHeader } from '@/widgets/sprint-browser/ui/sprint-header'

import { useTeamRoute } from '@/widgets/team-route'
import { SprintBrowser } from '@/widgets/sprint-browser'
import { Alert, AlertTitle, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import { TeamOverviewSkeleton } from './team-overview-skeleton'

/** Composes the team sprint destination after the route context resolves. */
export function TeamSprintsPage() {
  const route = useTeamRoute()
  if (route.isWorkspaceMismatch)
    return (
      <Alert>
        <AlertTitle>Workspace changed</AlertTitle>
        <AlertDescription>
          Open this team from your current workspace.
        </AlertDescription>
      </Alert>
    )
  if (route.isTeamError)
    return (
      <Alert>
        <AlertTitle>Team could not be loaded</AlertTitle>
        <AlertDescription>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void route.retryTeam()}
          >
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  if (route.isTeamPending || !route.team || !route.workspaceId)
    return <TeamOverviewSkeleton />

  return (
    <main
      className={cn(
        'flex h-full min-h-0 w-full flex-col overflow-hidden',
        'bg-background'
      )}
    >
      <SprintHeader />
      <SprintBrowser
        key={`${route.workspaceId}:${route.team.id}`}
        workspaceId={route.workspaceId}
        teamId={route.team.id}
        teamKey={route.team.key}
      />
    </main>
  )
}
