import type { JSONContent } from '@tiptap/core'

export function descriptionText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'mention')
    return '@' + String(node.attrs?.label ?? 'member')
  if (node.type === 'hardBreak') return '\n'
  const inline = ['paragraph', 'heading', 'codeBlock'].includes(node.type ?? '')
  return node.content?.map(descriptionText).join(inline ? '' : '\n') ?? ''
}
