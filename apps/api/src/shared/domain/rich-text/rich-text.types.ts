// Keep content types independent of TipTap and persistence dependencies.
export type RichTextJsonPrimitive = string | number | boolean | null
export interface RichTextJsonObject {
  readonly [key: string]: RichTextJsonValue
}
export type RichTextJsonValue =
  RichTextJsonPrimitive | RichTextJsonObject | readonly RichTextJsonValue[]

/** Defines a formatting mark on a rich-text node. */
export interface RichTextMark {
  readonly type: string
  readonly attrs?: RichTextJsonObject
}

/** Represents a node within a TipTap-compatible rich-text tree. */
export interface RichTextNode {
  readonly type: string
  readonly attrs?: RichTextJsonObject
  readonly content?: readonly RichTextNode[]
  readonly marks?: readonly RichTextMark[]
  readonly text?: string
}

/** Defines the structured rich-text document stored for a comment. */
export interface RichTextDocument {
  readonly type: 'doc'
  readonly content: readonly RichTextNode[]
}
