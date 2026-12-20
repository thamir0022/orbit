'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useTeamRoute } from '@/widgets/team-route'
import {
  meetingDetails,
  teamPath,
  type TeamScope,
} from '@/features/sprint-meetings/api/meetings'
import { MeetingSession } from '@/features/sprint-meetings/ui/meeting-session'
import { Button } from '@/shared/ui/button'

/** Revalidates the team before loading a room from a saved or shared URL. */
export function TeamMeetingPage({ meetingId }: { meetingId: string }) {
  const route = useTeamRoute()
  if (route.isWorkspacePending || route.isTeamPending)
    return <p role="status">Loading team…</p>
  if (
    route.isWorkspaceMismatch ||
    route.isTeamError ||
    !route.team ||
    !route.workspaceId ||
    route.team.workspaceId !== route.workspaceId
  )
    return <p role="alert">The team is unavailable in this workspace.</p>
  const scope = {
    workspaceSlug: route.workspaceSlug,
    workspaceId: route.workspaceId,
    teamKey: route.team.key,
    teamId: route.team.id,
  }
  return (
    <MeetingPageContent
      key={scope.workspaceId + scope.teamId + meetingId}
      scope={scope}
      meetingId={meetingId}
    />
  )
}

function MeetingPageContent({
  scope,
  meetingId,
}: {
  scope: TeamScope
  meetingId: string
}) {
  const detail = useQuery(meetingDetails(scope, meetingId))
  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-5 overflow-y-auto p-4 sm:p-6">
      <Link
        href={teamPath(scope) + '/sprints'}
        className="self-start text-sm underline"
      >
        Back to team sprints
      </Link>
      {detail.isPending && <p role="status">Loading meeting…</p>}
      {detail.isError && (
        <p role="alert">
          {detail.error.message}{' '}
          <Button variant="ghost" onClick={() => void detail.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {detail.data && !detail.isError && (
        <MeetingSession scope={scope} meeting={detail.data} />
      )}
    </main>
  )
}
