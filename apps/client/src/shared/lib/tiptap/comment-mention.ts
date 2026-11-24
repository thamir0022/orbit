import { mergeAttributes, Node } from '@tiptap/core'

/**
 * Represents an immutable member mention using a stable user UUID.
 * Its label is presentation-only and does not determine identity.
 */
export const MentionNode = Node.create({
  name: 'mention',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-id'),
        renderHTML: (attributes: Record<string, unknown>) => ({
          'data-id': attributes.id,
        }),
      },
      label: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-label'),
        renderHTML: (attributes: Record<string, unknown>) => ({
          'data-label': attributes.label,
        }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-type="mention"]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    const label = node.attrs.label

    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'mention',
        class:
          'inline-block rounded bg-primary/10 px-1 font-medium text-primary',
      }),
      `@${typeof label === 'string' ? label : 'member'}`,
    ]
  },

  renderText({ node }) {
    const label = node.attrs.label
    return `@${typeof label === 'string' ? label : 'member'}`
  },
})
