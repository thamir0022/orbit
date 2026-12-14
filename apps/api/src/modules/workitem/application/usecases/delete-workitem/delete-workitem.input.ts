/**
 * Input for soft deleting a work item within a workspace.
 *
 */
export interface DeleteWorkItemInput {
  readonly workspaceId: string
  readonly key: string
  readonly actorId: string
  /** Set by the team story route after resolving its team key. */
  readonly storyTeamId?: string
}
