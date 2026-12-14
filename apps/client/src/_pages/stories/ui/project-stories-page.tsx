'use client'

import { useWorkspace } from '@/entities/workspace/model/workspace.store'
import { ProjectNavigation } from '@/features/edit-project/ui/project-navigation'
import { StoriesList } from '@/widgets/stories-list'

/** Lists stories across the project's teams after the workspace session is ready. */
export function ProjectStoriesPage({
  workspaceSlug,
  projectKey,
}: {
  workspaceSlug: string
  projectKey: string
}) {
  const workspace = useWorkspace()
  if (workspace?.slug !== workspaceSlug)
    return <p role="status">Loading workspace…</p>
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      <ProjectNavigation
        active="stories"
        workspaceSlug={workspaceSlug}
        projectKey={projectKey}
      />
      <StoriesList
        key={workspace.id + '/' + projectKey}
        scope="project"
        scopeKey={projectKey}
        scopeName={projectKey}
        workspaceId={workspace.id}
        workspaceSlug={workspaceSlug}
      />
    </main>
  )
}
