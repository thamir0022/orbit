'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocuments } from '@/entities/document/api/get-documents.api'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  linkMeetingOutcome,
  meetingDetails,
  type Meeting,
  type TeamScope,
} from '../api/meetings'

/** Links private facilitator notes while preserving the meeting connection and document ownership. */
export function OutcomeNotes({
  scope,
  meeting,
  actorId,
  canEdit,
}: {
  scope: TeamScope
  meeting: Meeting
  actorId: string
  canEdit: boolean
}) {
  const cache = useQueryClient()
  const documents = useQuery({
    queryKey: ['meeting-note-options', scope.workspaceId, actorId],
    queryFn: getDocuments,
    enabled: canEdit,
  })
  const save = useMutation({
    mutationFn: (id: string) =>
      linkMeetingOutcome(scope.teamKey, meeting.id, id),
    onSuccess: () =>
      cache.invalidateQueries({
        queryKey: meetingDetails(scope, meeting.id).queryKey,
      }),
  })
  return (
    <section className="grid gap-2 p-4" aria-label="Facilitator notes">
      {canEdit && !!documents.data?.length && (
        <Select
          value={meeting.outcomeDocumentId ?? ''}
          disabled={save.isPending}
          onValueChange={(id) => save.mutate(id)}
        >
          <SelectTrigger aria-label="Choose your private outcome document">
            <SelectValue placeholder="Link your private outcome document" />
          </SelectTrigger>
          <SelectContent>
            {documents.data.map((doc) => (
              <SelectItem value={doc.id} key={doc.id}>
                {doc.title || 'Untitled document'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {documents.isError && <p role="alert">Could not load your documents.</p>}
      {save.isError && <p role="alert">{save.error.message}</p>}
      {meeting.outcomeDocumentId && (
        <a
          className="underline"
          target="_blank"
          rel="noopener noreferrer"
          href={
            '/' +
            encodeURIComponent(scope.workspaceSlug) +
            '/docs/' +
            encodeURIComponent(meeting.outcomeDocumentId)
          }
        >
          Open your outcome notes
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </section>
  )
}
