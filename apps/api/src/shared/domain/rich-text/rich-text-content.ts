import { ValueObject } from '@/shared/domain'
import { UuidUtil } from '@/shared/utils'
import type {
  RichTextDocument,
  RichTextJsonObject,
  RichTextMark,
  RichTextNode,
} from './rich-text.types'

interface RichTextProps {
  readonly document: RichTextDocument
  readonly mentionedUserIds: readonly string[]
}

const ALLOWED_NODES = new Set([
  'paragraph',
  'text',
  'hardBreak',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'codeBlock',
  'heading',
  'horizontalRule',
  'mention',
])

const ALLOWED_MARKS = new Set([
  'bold',
  'italic',
  'strike',
  'underline',
  'code',
  'link',
])

/**
 * Validates a bounded TipTap document and extracts referenced user IDs.
 * Keeps rich-text content immutable and independent of editor packages.
 */
export abstract class RichTextContent extends ValueObject<RichTextProps> {
  protected static readonly subject: string = 'Rich text'
  static readonly MAX_TEXT_LENGTH = 10_000
  static readonly MAX_JSON_LENGTH = 128_000
  static readonly MAX_NODES = 1_000
  static readonly MAX_DEPTH = 16
  static readonly MAX_MENTIONS = 50

  protected constructor(props: RichTextProps) {
    super(props)
  }

  /** Validates the document tree, content limits, links, and mention identities. */
  protected static parse(
    value: RichTextDocument,
    allowEmpty: boolean
  ): RichTextProps {
    let json: string

    try {
      json = JSON.stringify(value)
    } catch {
      throw this.invalid(`${this.subject} content must be serializable JSON`)
    }

    if (!json || json.length > this.MAX_JSON_LENGTH) {
      throw this.invalid(`${this.subject} content exceeds the allowed size`)
    }

    const document = JSON.parse(json) as RichTextDocument

    if (
      document?.type !== 'doc' ||
      !Array.isArray(document.content) ||
      Object.keys(document).some((key) => key !== 'type' && key !== 'content')
    ) {
      throw this.invalid(`${this.subject} content must be a TipTap document`)
    }

    const mentions = new Set<string>()
    const counters = { nodes: 0, textLength: 0 }

    for (const node of document.content as readonly RichTextNode[]) {
      this.validateNode(node, 1, mentions, counters)
    }

    if (!allowEmpty && counters.textLength === 0) {
      throw this.invalid(`${this.subject} content cannot be empty`)
    }

    return {
      document,
      mentionedUserIds: [...mentions],
    }
  }

  get value(): RichTextDocument {
    return structuredClone(this.props.document)
  }

  get mentionedUserIds(): readonly string[] {
    return [...this.props.mentionedUserIds]
  }

  // Recursively bound node depth and count to protect persistence and rendering.
  private static validateNode(
    node: RichTextNode,
    depth: number,
    mentions: Set<string>,
    counters: { nodes: number; textLength: number }
  ): void {
    counters.nodes += 1

    if (depth > this.MAX_DEPTH || counters.nodes > this.MAX_NODES) {
      throw this.invalid(
        `${this.subject} content is too deeply nested or complex`
      )
    }

    if (
      node === null ||
      typeof node !== 'object' ||
      !ALLOWED_NODES.has(node.type) ||
      Object.keys(node).some(
        (key) => !['type', 'attrs', 'content', 'marks', 'text'].includes(key)
      )
    ) {
      throw this.invalid(`${this.subject} contains an unsupported node`)
    }

    const attrs = node.attrs
    const permittedAttrs: readonly string[] =
      node.type === 'mention'
        ? ['id', 'label']
        : node.type === 'heading'
          ? ['level']
          : node.type === 'codeBlock'
            ? ['language']
            : node.type === 'orderedList'
              ? ['start', 'type']
              : node.type === 'taskItem'
                ? ['checked']
                : []

    this.validateAttrs(attrs, permittedAttrs)

    if (node.type === 'mention') {
      const id = attrs?.id

      if (typeof id !== 'string' || !UuidUtil.isValid(id)) {
        throw this.invalid('Mentions must reference a valid user ID')
      }

      if (
        attrs?.label !== undefined &&
        (typeof attrs.label !== 'string' || attrs.label.length > 120)
      ) {
        throw this.invalid('Invalid mention label')
      }

      mentions.add(id)
      if (mentions.size > this.MAX_MENTIONS) {
        throw this.invalid(
          `Too many mentions in one ${this.subject.toLowerCase()}`
        )
      }
      counters.textLength += 1
    }

    if (
      node.type === 'heading' &&
      ![1, 2, 3].includes(attrs?.level as number)
    ) {
      throw this.invalid('Invalid heading level')
    }

    if (
      node.type === 'codeBlock' &&
      attrs?.language !== undefined &&
      attrs.language !== null &&
      (typeof attrs.language !== 'string' || attrs.language.length > 40)
    ) {
      throw this.invalid('Invalid code language')
    }

    if (
      node.type === 'orderedList' &&
      attrs?.start !== undefined &&
      (!Number.isInteger(attrs.start) || (attrs.start as number) < 1)
    ) {
      throw this.invalid('Invalid ordered-list start')
    }

    if (
      node.type === 'orderedList' &&
      attrs?.type != null &&
      !['1', 'a', 'A', 'i', 'I'].includes(attrs.type as string)
    ) {
      throw this.invalid('Invalid ordered-list type')
    }

    if (
      node.type === 'taskItem' &&
      attrs?.checked !== undefined &&
      typeof attrs.checked !== 'boolean'
    ) {
      throw this.invalid('Invalid task-item state')
    }

    if (node.type === 'text') {
      if (typeof node.text !== 'string' || node.content !== undefined) {
        throw this.invalid('Text nodes must contain text only')
      }

      counters.textLength += node.text.trim().length
    } else if (node.text !== undefined || node.marks !== undefined) {
      throw this.invalid('Only text nodes may contain text or marks')
    }

    if (counters.textLength > this.MAX_TEXT_LENGTH) {
      throw this.invalid(`${this.subject} text exceeds the allowed length`)
    }

    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks)) {
        throw this.invalid('Invalid text formatting')
      }

      for (const mark of node.marks as readonly RichTextMark[]) {
        this.validateMark(mark)
      }
    }

    if (node.content !== undefined) {
      if (
        !Array.isArray(node.content) ||
        node.type === 'mention' ||
        node.type === 'hardBreak' ||
        node.type === 'horizontalRule'
      ) {
        throw this.invalid('Invalid child nodes')
      }

      for (const child of node.content as readonly RichTextNode[]) {
        this.validateNode(child, depth + 1, mentions, counters)
      }
    }
  }

  private static validateMark(mark: RichTextMark): void {
    if (
      !mark ||
      typeof mark !== 'object' ||
      !ALLOWED_MARKS.has(mark.type) ||
      Object.keys(mark).some((key) => !['type', 'attrs'].includes(key))
    ) {
      throw this.invalid('Unsupported formatting mark')
    }

    this.validateAttrs(
      mark.attrs,
      mark.type === 'link' ? ['href', 'target', 'rel', 'class', 'title'] : []
    )

    if (mark.type === 'link') {
      const href = mark.attrs?.href
      if (typeof href !== 'string' || !this.isSafeHref(href)) {
        throw this.invalid('Links must use a safe URL')
      }
      if (
        mark.attrs?.target != null &&
        !['_blank', '_self'].includes(mark.attrs.target as string)
      ) {
        throw this.invalid('Invalid link target')
      }
      if (mark.attrs?.rel != null && typeof mark.attrs.rel !== 'string') {
        throw this.invalid('Invalid link attributes')
      }
      if (mark.attrs?.class != null && typeof mark.attrs.class !== 'string') {
        throw this.invalid('Invalid link attributes')
      }
      if (mark.attrs?.title != null && typeof mark.attrs.title !== 'string') {
        throw this.invalid('Invalid link title')
      }
    }
  }

  private static validateAttrs(
    attrs: RichTextJsonObject | undefined,
    allowedKeys: readonly string[]
  ): void {
    if (attrs === undefined) return

    if (
      !attrs ||
      typeof attrs !== 'object' ||
      Array.isArray(attrs) ||
      Object.keys(attrs).some((key) => !allowedKeys.includes(key))
    ) {
      throw this.invalid(`${this.subject} contains unsupported attributes`)
    }
  }

  private static isSafeHref(href: string): boolean {
    if (href.startsWith('/') && !href.startsWith('//')) return true

    try {
      const parsed = new URL(href)
      return ['https:', 'http:', 'mailto:'].includes(parsed.protocol)
    } catch {
      return false
    }
  }

  protected static invalid(message: string): Error {
    return new Error(message)
  }
}
