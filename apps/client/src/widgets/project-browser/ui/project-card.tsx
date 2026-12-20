import Link from 'next/link'

import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar'

import { Badge } from '@/shared/ui/badge'

import { Card, CardContent } from '@/shared/ui/card'

import type { Project } from '@/entities/project/model/project.types'
import { formatEnumLabel } from '@/shared/lib/format-enum-label'
import { getInitials } from '@/shared/lib/get-initials'
import { formatDate } from '@/shared/lib/format-date'

/** Opens a project from its compact board or mobile summary. */
export function ProjectCard({
  project,
  workspaceSlug,
}: {
  project: Project
  workspaceSlug: string
}) {
  return (
    <Link
      href={`/${workspaceSlug}/projects/${project.key}/overview`}
      className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <Card className="gap-0 py-0 transition-colors hover:border-foreground/20">
        <CardContent className="p-3.5">
          {/* Project identity */}
          <div className="flex min-w-0 items-center gap-3">
            <Avatar aria-hidden="true" className="size-8 shrink-0">
              <AvatarFallback className="text-xs font-medium">
                {getInitials(project.name)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-sm font-medium leading-5">
                {project.name}
              </h3>
            </div>
          </div>

          {/* Project metadata */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="secondary">{formatEnumLabel(project.status)}</Badge>
            <Badge variant="outline" className="text-[10px] font-normal">
              {formatEnumLabel(project.stage)}
            </Badge>

            <Badge variant="outline" className="text-[10px] font-normal">
              {formatEnumLabel(project.priority)}
            </Badge>
          </div>

          {/* Project lead */}
          <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
            <div className="flex min-w-0 items-center gap-2">
              <Avatar aria-hidden="true" className="size-5 shrink-0">
                <AvatarImage
                  src={project.lead?.avatarUrl ?? undefined}
                  alt={project.lead?.displayName ?? 'Unassigned'}
                />

                <AvatarFallback className="text-[9px]">
                  {getInitials(project.lead?.displayName)}
                </AvatarFallback>
              </Avatar>

              <span className="min-w-0 truncate text-xs">
                {project.lead?.displayName ?? 'Unassigned'}
              </span>
            </div>

            <span className="shrink-0 text-[11px]">
              {formatDate(project.targetEndDate, {
                year: '2-digit',
                month: 'short',
                weekday: undefined,
              })}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
