// Keep content types independent of TipTap and persistence dependencies.
export type CommentJsonPrimitive = string | number | boolean | null
export interface CommentJsonObject {
  readonly [key: string]: CommentJsonValue
}
export type CommentJsonValue =
  CommentJsonPrimitive | CommentJsonObject | readonly CommentJsonValue[]

/** Defines a formatting mark on a rich-text node. */
export interface CommentMark {
  readonly type: string
  readonly attrs?: CommentJsonObject
}

/** Represents a node within a TipTap-compatible rich-text tree. */
export interface CommentNode {
  readonly type: string
  readonly attrs?: CommentJsonObject
  readonly content?: readonly CommentNode[]
  readonly marks?: readonly CommentMark[]
  readonly text?: string
}

/** Defines the structured rich-text document stored for a comment. */
export interface CommentContentDocument {
  readonly type: 'doc'
  readonly content: readonly CommentNode[]
}
