'use client'

import dynamic from 'next/dynamic'
import { useCallback, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shared/ui/button'
import { useUser } from '@/entities/user/model/user.store'
import { OutcomeNotes } from './outcome-notes'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog'
import {
  ceremonyNames,
  endMeeting,
  joinMeeting,
  meetingDetails,
  sprintMeetings,
  type Admission,
  type Meeting,
  type TeamScope,
} from '../api/meetings'
import { CeremonyContext } from './ceremony-context'
import type { MediaChoices } from './meeting-room'

const MeetingRoom = dynamic(() => import('./meeting-room'), {
  ssr: false,
  loading: () => <p role="status">Connecting to meeting…</p>,
})
const MeetingPreview = dynamic(() => import('./meeting-preview'), {
  ssr: false,
})
const devicesOff: MediaChoices = { microphone: false, camera: false }

/** Keeps admission credentials and media intent within the lifetime of this page. */
export function MeetingSession({
  scope,
  meeting,
}: {
  scope: TeamScope
  meeting: Meeting
}) {
  const cache = useQueryClient()
  const user = useUser()
  const options = sprintMeetings(scope, meeting.sprintId)
  const list = useQuery(options)
  const detailKey = meetingDetails(scope, meeting.id).queryKey
  const [choices, setChoices] = useState(devicesOff)
  const [admission, setAdmission] = useState<Admission | null>(null)
  const [notice, setNotice] = useState('')
  const disconnected = useCallback(
    (message: string) => {
      setAdmission(null)
      setChoices(devicesOff)
      setNotice(message)
      void cache.invalidateQueries({
        queryKey: meetingDetails(scope, meeting.id).queryKey,
      })
    },
    [cache, scope, meeting.id]
  )
  const join = useMutation({
    mutationFn: async () => {
      setNotice('')
      setAdmission(await joinMeeting(scope.teamKey, meeting.id))
    },
    meta: { handlesError: true },
    retry: false,
  })
  const end = useMutation({
    mutationFn: () => endMeeting(scope.teamKey, meeting.id),
    meta: { handlesError: true },
    onSuccess: () => {
      setAdmission(null)
      cache.setQueryData(detailKey, { ...meeting, state: 'ended' })
    },
    onSettled: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: detailKey }),
        cache.invalidateQueries({ queryKey: options.queryKey }),
      ]),
  })
  const available = list.data?.enabled !== false
  return (
    <>
      <h1 className="text-2xl font-semibold">
        {ceremonyNames[meeting.ceremony]}
      </h1>
      {meeting.state !== 'open' && (
        <p role="status">
          {meeting.state === 'ended'
            ? 'This meeting has ended.'
            : 'This meeting is ending.'}
        </p>
      )}
      {!available && <p role="status">Meeting calls are unavailable.</p>}
      {meeting.state === 'open' &&
        available &&
        (admission ? (
          <MeetingRoom
            admission={admission}
            choices={choices}
            leave={() => disconnected('You left the meeting.')}
            disconnected={disconnected}
          />
        ) : (
          <section
            aria-labelledby="join-heading"
            className="space-y-4 rounded-xl border p-4"
          >
            <h2 id="join-heading" className="font-semibold">
              Before you join
            </h2>
            {user && <p>Joining as {user.displayName}</p>}
            <p className="text-sm text-muted-foreground">
              Choose what to share. Leave both devices off to listen only.
            </p>
            <fieldset
              disabled={join.isPending}
              className="flex flex-wrap gap-4"
            >
              <legend className="sr-only">Devices to enable on joining</legend>
              <Label>
                <Checkbox
                  checked={choices.microphone}
                  onCheckedChange={(checked) =>
                    setChoices({ ...choices, microphone: checked === true })
                  }
                />
                Join with microphone
              </Label>
              <Label>
                <Checkbox
                  checked={choices.camera}
                  onCheckedChange={(checked) =>
                    setChoices({ ...choices, camera: checked === true })
                  }
                />
                Join with camera
              </Label>
            </fieldset>
            {(choices.camera || choices.microphone) && (
              <MeetingPreview choices={choices} change={setChoices} />
            )}
            <Button disabled={join.isPending} onClick={() => join.mutate()}>
              {join.isPending
                ? 'Joining…'
                : choices.microphone || choices.camera
                  ? 'Join meeting'
                  : 'Join listen-only'}
            </Button>
            {join.error && <p role="alert">{join.error.message}</p>}
            {notice && <p role="status">{notice}</p>}
          </section>
        ))}
      {available &&
        !list.isError &&
        list.data?.canFacilitate &&
        meeting.state !== 'ended' && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                disabled={end.isPending}
                className="self-start"
              >
                {meeting.state === 'ending'
                  ? 'Retry ending meeting'
                  : 'End meeting for everyone'}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  End this meeting for everyone?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Everyone will be disconnected and this room will close.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => end.mutate()}
                >
                  End meeting
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      {end.error && <p role="alert">{end.error.message}</p>}
      <details open={!admission} className="rounded-xl border p-4">
        <summary className="cursor-pointer font-medium">Sprint context</summary>
        <CeremonyContext scope={scope} meeting={meeting} />
        {meeting.ceremony === 'retrospective' &&
          user &&
          (list.data?.canFacilitate || meeting.outcomeDocumentId) && (
            <OutcomeNotes
              scope={scope}
              meeting={meeting}
              actorId={user.id}
              canEdit={Boolean(
                list.data?.canFacilitate && meeting.state === 'open'
              )}
            />
          )}
      </details>
    </>
  )
}
