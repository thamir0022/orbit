/** Defines the input for soft-deleting a comment. */
export interface DeleteCommentInput {
  readonly workspaceId: string
  readonly actorId: string
  readonly commentId: string
}
