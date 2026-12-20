import { getSchema, type JSONContent } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { z } from 'zod'

export const sprintContentExtensions = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
  TaskList,
  TaskItem.configure({ nested: true }),
]

const schema = getSchema(sprintContentExtensions)

export function sprintContentField(maxLength: number) {
  return z
    .custom<JSONContent>(
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        'type' in value &&
        value.type === 'doc'
    )
    .nullable()
    .superRefine((value, context) => {
      if (!value) return
      try {
        const doc = schema.nodeFromJSON(value)
        doc.check()
        const text = doc.textBetween(0, doc.content.size, '\n', (node) =>
          node.type.name === 'hardBreak' ? '\n' : ''
        )
        if (text.length > maxLength)
          context.addIssue({
            code: 'custom',
            message: `Use ${maxLength} characters or fewer.`,
          })
      } catch {
        context.addIssue({
          code: 'custom',
          message: 'Enter a valid rich-text document.',
        })
      }
    })
}
