import { ProjectStoriesPage } from '@/_pages/stories/ui/project-stories-page'

/** Opens the Stories tab for the project identified by the URL. */
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; key: string }>
}) {
  const { slug, key } = await params
  return <ProjectStoriesPage workspaceSlug={slug} projectKey={key} />
}
