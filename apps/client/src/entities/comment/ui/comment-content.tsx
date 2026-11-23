'use client'

import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { StarterKit } from '@tiptap/starter-kit'

import { MentionNode } from '@/shared/lib/tiptap/comment-mention'
import { cn } from '@/shared/lib/utils'

interface CommentContentProps {
  readonly content: JSONContent | null
  readonly className?: string
}

/** Renders validated rich-text comment content without edit controls. */
export function CommentContent({ content, className }: CommentContentProps) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: true,
          HTMLAttributes: {
            target: '_blank',
            rel: 'noopener noreferrer',
          },
        },
      }),
      MentionNode,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: content ?? { type: 'doc', content: [] },
    editorProps: {
      attributes: {
        class: 'outline-none',
        'aria-label': 'Comment content',
      },
    },
  })

  if (!content) {
    return (
      <p className="text-sm italic text-muted-foreground">
        This comment was deleted.
      </p>
    )
  }

  if (!editor) {
    return <div className="min-h-5" aria-hidden="true" />
  }

  return (
    <EditorContent
      editor={editor}
      className={cn(
        'min-w-0 text-sm leading-6 wrap-break-word text-foreground/90',
        '[&_p]:my-1 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0',
        '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5',
        '[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5',
        '[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3',
        '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-3',
        '[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-3',
        '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5',
        className
      )}
    />
  )
}
