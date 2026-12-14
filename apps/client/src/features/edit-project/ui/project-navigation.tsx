import Link from 'next/link'
import { BackButton } from '@/shared/ui/back-button'
import { Button } from '@/shared/ui/button'
import { Spinner } from '@/shared/ui/spinner'
import {
  getProjectOverviewPath,
  getProjectUserStoriesPath,
} from '../lib/update-project.utils'

/** Keeps the overview and story browser connected to the same project. */
export function ProjectNavigation({
  workspaceSlug,
  projectKey,
  active,
  saving,
}: {
  workspaceSlug: string
  projectKey: string
  active: 'overview' | 'stories'
  saving?: boolean
}) {
  return (
    <div className="mb-4 shrink-0">
      <BackButton
        title="Projects"
        fallbackHref={`/${workspaceSlug}/projects`}
      />
      <nav
        aria-label="Project navigation"
        className="mt-3 flex items-center gap-1"
      >
        {(
          [
            [
              'overview',
              'Overview',
              getProjectOverviewPath(workspaceSlug, projectKey),
            ],
            [
              'stories',
              'Stories',
              getProjectUserStoriesPath(workspaceSlug, projectKey),
            ],
          ] as const
        ).map(([id, label, href]) => (
          <Button
            key={id}
            asChild
            size="sm"
            variant={active === id ? 'secondary' : 'ghost'}
            className="h-8 rounded-full px-3"
          >
            <Link href={href} aria-current={active === id ? 'page' : undefined}>
              {label}
            </Link>
          </Button>
        ))}
        {saving && (
          <span
            role="status"
            className="ml-auto flex items-center gap-1.5 text-xs"
          >
            <Spinner className="size-3" aria-hidden="true" />
            Saving…
          </span>
        )}
      </nav>
    </div>
  )
}
