'use client'

import { useMemo } from 'react'

import type { OnChangeFn, SortingState } from '@tanstack/react-table'

import { ProjectCard } from './project-card'

import type { Project } from '@/entities/project/model/project.types'

import { createProjectColumns } from './project-columns'

import { ProjectDataTable } from './project-data-table'

interface ProjectListProps {
  readonly projects: readonly Project[]
  readonly workspaceSlug: string

  readonly sorting: SortingState

  readonly onSortingChange: OnChangeFn<SortingState>
}

/** Renders the same result page as sortable desktop rows or compact mobile cards. */
export const ProjectList = ({
  projects,
  workspaceSlug,
  sorting,
  onSortingChange,
}: ProjectListProps) => {
  const columns = useMemo(
    () =>
      createProjectColumns({
        workspaceSlug,
      }),
    [workspaceSlug]
  )

  return (
    <>
      <div className="hidden md:block">
        <ProjectDataTable
          columns={columns}
          data={projects}
          sorting={sorting}
          onSortingChange={onSortingChange}
        />
      </div>
      <ul aria-label="Projects" className="space-y-2 p-3 md:hidden">
        {projects.map((project) => (
          <li key={project.id}>
            <ProjectCard project={project} workspaceSlug={workspaceSlug} />
          </li>
        ))}
      </ul>
    </>
  )
}
