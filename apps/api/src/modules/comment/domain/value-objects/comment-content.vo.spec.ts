import type {
  CommentContentDocument,
  CommentJsonObject,
} from '../interfaces/comment-content.interface'
import { CommentContent } from './comment-content.vo'

const numberedList = (attrs: CommentJsonObject): CommentContentDocument => ({
  type: 'doc',
  content: [
    {
      type: 'orderedList',
      attrs,
      content: [
        {
          type: 'listItem',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'First' }] },
          ],
        },
      ],
    },
  ],
})

describe('numbered list comments', () => {
  it('accepts the default attributes emitted by the comment editor', () => {
    expect(() =>
      CommentContent.create(numberedList({ start: 1, type: null }))
    ).not.toThrow()
  })

  const invalidAttributes: CommentJsonObject[] = [
    { start: 0 },
    { start: 1, other: true },
    { start: 1, type: 'unsupported' },
  ]

  it.each(invalidAttributes)('rejects invalid attributes %o', (attrs) => {
    expect(() => CommentContent.create(numberedList(attrs))).toThrow()
  })
})
