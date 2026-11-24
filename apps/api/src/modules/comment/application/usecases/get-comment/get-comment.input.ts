/** Input for retrieving an individual workspace comment. */
export interface GetCommentInput {
  readonly workspaceId: string
  readonly actorId: string
  readonly commentId: string
}
