import { notFound } from 'next/navigation'
import { z } from 'zod'
import { SprintDetailsPage } from '@/_pages/team/ui/sprint-details-page'

export default async function Page({
  params,
}: {
  params: Promise<{ sprintId: string }>
}) {
  const { sprintId } = await params
  if (/^[1-9]\d*$/.test(sprintId) && Number.isSafeInteger(Number(sprintId))) {
    return <SprintDetailsPage reference={Number(sprintId)} />
  }
  if (z.uuid().safeParse(sprintId).success)
    return <SprintDetailsPage reference={sprintId} />
  notFound()
}
