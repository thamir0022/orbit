import { Badge } from '@/shared/ui/badge'

import { ProjectCard } from './project-card'

import { cn } from '@/shared/lib/utils'

import {
  ProjectStatus,
  type Project,
} from '@/entities/project/model/project.types'
import { formatEnumLabel } from '@/shared/lib/format-enum-label'

interface ProjectBoardProps {
  readonly projects: readonly Project[]
  readonly workspaceSlug: string
}

const STATUS_COLUMNS = [
  ProjectStatus.ACTIVE,
  ProjectStatus.PAUSED,
  ProjectStatus.COMPLETED,
  ProjectStatus.CANCELED,
  ProjectStatus.ARCHIVED,
] as const

const STATUS_STYLES: Record<
  ProjectStatus,
  {
    readonly column: string
    readonly indicator: string
  }
> = {
  [ProjectStatus.ACTIVE]: {
    column: 'bg-emerald-500/5',
    indicator: 'bg-emerald-500/60',
  },

  [ProjectStatus.PAUSED]: {
    column: 'bg-amber-500/5',
    indicator: 'bg-amber-500/60',
  },

  [ProjectStatus.COMPLETED]: {
    column: 'bg-sky-500/5',
    indicator: 'bg-sky-500/60',
  },

  [ProjectStatus.CANCELED]: {
    column: 'bg-rose-500/5',
    indicator: 'bg-rose-500/60',
  },

  [ProjectStatus.ARCHIVED]: {
    column: 'bg-muted/30',
    indicator: 'bg-foreground/30',
  },
}

const groupProjectsByStatus = (
  projects: readonly Project[]
): Map<ProjectStatus, Project[]> => {
  const grouped = new Map<ProjectStatus, Project[]>()

  for (const project of projects) {
    const current = grouped.get(project.status) ?? []

    current.push(project)

    grouped.set(project.status, current)
  }

  return grouped
}

/** Groups the current page into horizontally scrollable status columns. */
export const ProjectBoard = ({
  projects,
  workspaceSlug,
}: ProjectBoardProps) => {
  const projectsByStatus = groupProjectsByStatus(projects)

  return (
    <div className="flex w-max gap-3 p-3 pb-5">
      {STATUS_COLUMNS.map((status) => {
        const statusProjects = projectsByStatus.get(status) ?? []

        const styles = STATUS_STYLES[status]

        return (
          <section
            key={status}
            aria-labelledby={`project-status-${status}`}
            className={cn(
              'w-72 shrink-0 rounded-xl p-2 sm:w-80',
              styles.column
            )}
          >
            {/* Status header */}
            <div className="flex items-center justify-between px-2 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-2 shrink-0 rounded-full',
                    styles.indicator
                  )}
                />

                <h2
                  id={`project-status-${status}`}
                  className="truncate text-sm font-medium"
                >
                  {formatEnumLabel(status)}
                </h2>

                <Badge
                  variant="secondary"
                  className="min-w-5 justify-center rounded-full px-1.5 text-[10px]"
                >
                  {statusProjects.length}
                </Badge>
              </div>
            </div>

            {/* Cards */}
            <div className="space-y-2">
              {statusProjects.length === 0 ? (
                <div className="flex min-h-20 items-center justify-center rounded-lg border border-dashed">
                  <span className="text-xs">No projects</span>
                </div>
              ) : (
                statusProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    workspaceSlug={workspaceSlug}
                  />
                ))
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
