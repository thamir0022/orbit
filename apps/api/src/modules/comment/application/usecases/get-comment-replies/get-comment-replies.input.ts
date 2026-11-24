/** Input for retrieving paginated replies to a root comment. */
export interface GetCommentRepliesInput {
  readonly workspaceId: string
  readonly actorId: string
  readonly commentId: string
  readonly limit?: number
  readonly cursor?: string
}
