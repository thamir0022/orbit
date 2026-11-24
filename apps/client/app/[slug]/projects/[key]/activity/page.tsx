import { redirect } from 'next/navigation'

import { getProjectOverviewPath } from '@/features/edit-project/lib/update-project.utils'

export default async function ProjectActivityPage({
  params,
}: {
  params: Promise<{ slug: string; key: string }>
}) {
  const { slug, key } = await params
  redirect(getProjectOverviewPath(slug, key))
}
