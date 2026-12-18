import { WorkspaceOverviewPage } from '@/_pages/overview/ui/workspace-overview-page'

/** Opens the overview for the workspace in the current route. */
export default async function Overview({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <WorkspaceOverviewPage slug={slug} />
}
