'use client'

import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/ui/tabs'
import { SprintBrowser } from '@/widgets/sprint-browser'
import { SprintPlanning } from '@/features/sprint-planning'
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { TeamDetailHeader } from '@/widgets/team-detail/ui/team-detail-header'
import { useTeamRoute } from '@/widgets/team-route'
import { TeamOverviewSkeleton } from './team-overview-skeleton'

/** Opens the backlog and sprint lifecycle once the route team is resolved. */
export function TeamSprintsPage() {
  const route = useTeamRoute()
  if (route.isTeamPending || route.isWorkspacePending) {
    return <TeamOverviewSkeleton />
  }

  const { team, workspaceId, workspaceSlug } = route
  if (
    route.isTeamError ||
    !team ||
    !workspaceId ||
    team.workspaceId !== workspaceId
  ) {
    return (
      <Alert className="mx-auto max-w-lg">
        <AlertTitle>Could not load this team</AlertTitle>
        <AlertDescription>
          {route.teamError?.message ??
            'The team is unavailable in this workspace.'}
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
  }

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-[1600px] flex-col gap-6 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
      <TeamDetailHeader
        team={team}
        workspaceSlug={workspaceSlug}
        activeTab="sprints"
      />
      <Tabs defaultValue="planning" key={team.id}>
        <TabsList aria-label="Sprint views">
          <TabsTrigger value="planning">Planning</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>
        <TabsContent value="timeline">
          <SprintBrowser
            workspaceId={workspaceId}
            teamKey={team.key}
            teamId={team.id}
          />
        </TabsContent>
        <TabsContent value="planning">
          <SprintPlanning
            key={team.id}
            workspaceId={workspaceId}
            workspaceSlug={workspaceSlug}
            teamKey={team.key}
            teamId={team.id}
          />
        </TabsContent>
      </Tabs>
    </main>
  )
}
