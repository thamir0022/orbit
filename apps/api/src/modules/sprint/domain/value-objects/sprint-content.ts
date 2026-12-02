import { Schema } from 'prosemirror-model'
import type { DocumentContent } from '@/modules/document/domain/interfaces/document.interface'
import { SprintValidationException } from '../exceptions/sprint-validation.exception'

/** The document grammar used by the compact sprint editor. */
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    heading: {
      group: 'block',
      content: 'inline*',
      attrs: {
        level: {
          default: 1,
          validate: (value: unknown) => {
            if (![1, 2, 3].includes(Number(value)) || typeof value !== 'number')
              throw new RangeError('Invalid heading level')
          },
        },
      },
    },
    hardBreak: { inline: true, group: 'inline' },
    horizontalRule: { group: 'block' },
    blockquote: { group: 'block', content: 'block+' },
    codeBlock: {
      group: 'block',
      content: 'text*',
      marks: '',
      attrs: { language: { default: null, validate: 'string|null' } },
    },
    bulletList: { group: 'block', content: 'listItem+' },
    orderedList: {
      group: 'block',
      content: 'listItem+',
      attrs: {
        start: { default: 1, validate: 'number' },
        type: { default: null, validate: 'string|null' },
      },
    },
    listItem: { content: 'paragraph block*' },
    taskList: { group: 'block', content: 'taskItem+' },
    taskItem: {
      content: 'paragraph block*',
      attrs: { checked: { default: false, validate: 'boolean' } },
    },
  },
  marks: {
    bold: {},
    italic: {},
    strike: {},
    underline: {},
    code: { excludes: '_' },
  },
})

export function sprintParagraphs(value: string): DocumentContent {
  return {
    type: 'doc',
    content: value
      .split(/\r\n?|\n/)
      .map((text) =>
        text
          ? { type: 'paragraph', content: [{ type: 'text', text }] }
          : { type: 'paragraph' }
      ),
  }
}

export function sprintContentText(value: DocumentContent | null): string {
  if (!value) return ''
  const doc = schema.nodeFromJSON(value)
  return doc.textBetween(0, doc.content.size, '\n', (node) =>
    node.type.name === 'hardBreak' ? '\n' : ''
  )
}

export function normalizeSprintContent(
  value: DocumentContent | string | null | undefined,
  maxLength: number,
  fieldName: string
): DocumentContent | null {
  if (value == null) return null
  const content = typeof value === 'string' ? sprintParagraphs(value) : value
  let canonical: DocumentContent
  let text: string
  try {
    if (content.type !== 'doc') throw new RangeError()
    if (
      content.content === undefined ||
      (Array.isArray(content.content) && content.content.length === 0)
    )
      return null
    const doc = schema.nodeFromJSON(content)
    doc.check()
    canonical = doc.toJSON() as DocumentContent
    text = sprintContentText(canonical)
  } catch {
    throw new SprintValidationException(
      `${fieldName} must be a valid rich-text document.`
    )
  }
  if (!text.trim()) return null
  if (text.length > maxLength) {
    throw new SprintValidationException(
      `${fieldName} cannot exceed ${maxLength} characters.`
    )
  }
  return canonical
}
