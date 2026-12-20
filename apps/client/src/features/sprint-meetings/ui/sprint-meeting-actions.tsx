'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shared/ui/button'
import {
  ceremonyNames,
  sprintMeetings,
  startMeeting,
  teamPath,
  type Ceremony,
  type TeamScope,
} from '../api/meetings'

/** Shows the available start or join action for each ceremony of the selected sprint. */
export function SprintMeetingActions({
  sprintId,
  ...scope
}: TeamScope & { sprintId: string }) {
  const router = useRouter()
  const cache = useQueryClient()
  const options = sprintMeetings(scope, sprintId)
  const list = useQuery(options)
  const href = (id: string) =>
    teamPath(scope) + '/meetings/' + encodeURIComponent(id)
  const start = useMutation({
    mutationFn: (ceremony: Ceremony) =>
      startMeeting(scope.teamKey, sprintId, ceremony),
    meta: { handlesError: true },
    onSuccess: (meeting) => {
      void cache.invalidateQueries({ queryKey: options.queryKey })
      router.push(href(meeting.id))
    },
  })
  return (
    <section
      className="grid gap-3 rounded-xl border p-4"
      aria-label="Sprint meetings"
    >
      <h3 className="font-semibold">Sprint meetings</h3>
      {list.isPending && <p role="status">Loading meetings…</p>}
      {list.isError && (
        <p role="status">
          {list.error.message}{' '}
          <Button size="sm" variant="ghost" onClick={() => void list.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {list.data?.enabled === false && (
        <p role="status">Meeting calls are unavailable.</p>
      )}
      {list.data && list.data.enabled !== false && !list.isError && (
        <div className="flex flex-wrap gap-2">
          {(['review', 'retrospective'] as const).map((ceremony) => {
            const room = list.data.meetings.find(
              (m) => m.ceremony === ceremony && m.state !== 'ended'
            )
            const name = ceremonyNames[ceremony].toLowerCase()
            if (room?.state === 'open')
              return (
                <Button key={ceremony} variant="outline" asChild>
                  <Link href={href(room.id)}>Join {name}</Link>
                </Button>
              )
            if (room?.state === 'ending' && list.data.canFacilitate)
              return (
                <Button key={ceremony} variant="outline" asChild>
                  <Link href={href(room.id)}>Finish ending {name}</Link>
                </Button>
              )
            return (
              <Button
                key={ceremony}
                variant="outline"
                disabled={
                  start.isPending ||
                  !list.data.canFacilitate ||
                  room?.state === 'ending'
                }
                onClick={() => start.mutate(ceremony)}
              >
                {room?.state === 'ending'
                  ? 'Ending ' + name
                  : list.data.canFacilitate
                    ? 'Start ' + name
                    : 'Awaiting ' + name}
              </Button>
            )
          })}
        </div>
      )}
      {start.error && <p role="alert">{start.error.message}</p>}
    </section>
  )
}
