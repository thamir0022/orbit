import { TeamMeetingPage } from '@/_pages/team/ui/team-meeting-page'

/** Resolves the route identifier before opening the team meeting lobby. */
export default async function Page({
  params,
}: {
  params: Promise<{ meetingId: string }>
}) {
  const { meetingId } = await params
  return <TeamMeetingPage meetingId={meetingId} />
}
