import { DomainException } from '@/shared/domain'
import { RichTextContent } from '@/shared/domain/rich-text/rich-text-content'
import type {
  RichTextDocument,
  RichTextNode,
} from '@/shared/domain/rich-text/rich-text.types'

function plainText(node: RichTextNode): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'mention')
    return (
      '@' +
      (typeof node.attrs?.label === 'string' ? node.attrs.label : 'member')
    )
  if (node.type === 'hardBreak') return '\n'
  const inline = ['paragraph', 'heading', 'codeBlock'].includes(node.type)
  return node.content?.map(plainText).join(inline ? '' : '\n') ?? ''
}

export class ProjectDescription extends RichTextContent {
  protected static readonly subject = 'Project description'

  static create(value: RichTextDocument): ProjectDescription {
    const result = new ProjectDescription(this.parse(value, true))
    this.validateStructure(result.props.document)
    if (result.text.length > 1000)
      throw this.invalid('Project description must be at most 1000 characters')
    return result
  }

  get text(): string {
    return this.props.document.content.map(plainText).join('\n')
  }

  private static validateStructure(node: RichTextNode): void {
    const children = node.content ?? []
    const inline = ['text', 'mention', 'hardBreak']
    const blocks = [
      'heading',
      'paragraph',
      'blockquote',
      'codeBlock',
      'bulletList',
      'orderedList',
      'taskList',
      'horizontalRule',
    ]
    let allowed: readonly string[]
    switch (node.type) {
      case 'doc':
      case 'blockquote':
      case 'listItem':
      case 'taskItem':
        allowed = blocks
        break
      case 'orderedList':
      case 'bulletList':
        allowed = ['listItem']
        break
      case 'taskList':
        allowed = ['taskItem']
        break
      case 'heading':
      case 'paragraph':
        allowed = inline
        break
      case 'codeBlock':
        allowed = ['text']
        break
      default:
        allowed = []
    }
    if (
      children.some((child) => !allowed.includes(child.type)) ||
      (['listItem', 'taskItem'].includes(node.type) &&
        children[0]?.type !== 'paragraph') ||
      (['taskList', 'bulletList', 'orderedList', 'blockquote'].includes(
        node.type
      ) &&
        !children.length) ||
      (node.type === 'codeBlock' &&
        children.some((child) => child.marks?.length)) ||
      (node.type === 'text' && !node.text)
    ) {
      throw this.invalid('Invalid project description block structure')
    }
    for (const child of children) this.validateStructure(child)
  }

  protected static invalid(message: string): DomainException {
    return new DomainException({
      code: 'PROJECT_DESCRIPTION_INVALID',
      message,
      statusCode: 400,
    })
  }
}
