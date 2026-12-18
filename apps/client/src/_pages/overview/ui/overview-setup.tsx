'use client'

import { Circle, CircleCheck } from 'lucide-react'

import type { WorkspaceOverview } from '@/entities/workspace/api/get-workspace-overview.api'
import { CreateProjectDialog } from '@/features/create-project'
import { CreateStoryDialog } from '@/features/create-story/ui/create-story-dialog'
import { InviteMemberDialog } from '@/features/invite-member'
import { CreateTeamDialog } from '@/features/team/create-team'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'

/** Offers the remaining setup actions for this workspace. */
export function OverviewSetup({
  setup,
  slug,
}: {
  setup: WorkspaceOverview['setup']
  slug: string
}) {
  const steps = [
    {
      title: 'Invite a teammate',
      done: setup.hasTeammate,
      action: <InviteMemberDialog />,
    },
    {
      title: 'Create a team',
      done: Boolean(setup.firstTeamKey),
      action: <CreateTeamDialog size="sm" />,
    },
    {
      title: 'Create a project',
      done: setup.hasProject,
      action: <CreateProjectDialog />,
    },
    {
      title: 'Create a story',
      done: setup.hasStory,
      action: setup.firstTeamKey ? (
        <CreateStoryDialog teamKey={setup.firstTeamKey} workspaceSlug={slug} />
      ) : (
        <span className="text-xs text-muted-foreground">
          Create a team first
        </span>
      ),
    },
  ]
  const completed = steps.filter((step) => step.done).length
  if (completed === steps.length) return null

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>
          <h2>Workspace setup</h2>
        </CardTitle>
        <span role="status" className="text-xs text-muted-foreground">
          {completed} of {steps.length} complete
        </span>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {steps.map(({ title, done, action }) => (
            <li
              key={title}
              className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2"
            >
              <span className="flex items-center gap-2.5 text-sm">
                {done ? (
                  <CircleCheck
                    aria-hidden="true"
                    className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  />
                ) : (
                  <Circle
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                )}
                {title}
              </span>
              {done ? (
                <span className="text-xs text-muted-foreground">Complete</span>
              ) : (
                action
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
