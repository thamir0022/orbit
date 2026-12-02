/**
 * Input for retrieving a single sprint.
 */
export type GetSprintInput = {
  readonly workspaceId: string
  readonly teamId: string
  readonly actorId: string
} & ({ readonly sprintId: string } | { readonly number: number })
