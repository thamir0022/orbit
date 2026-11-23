'use client'

import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'

import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'

import { HugeiconsIcon } from '@hugeicons/react'
import SentIcon from '@hugeicons/core-free-icons/SentIcon'
import { Placeholder } from '@tiptap/extensions'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { SlashCommands } from '@/shared/ui/tiptap/tiptap-ui/slash-dropdown-menu'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import { Kbd, KbdGroup } from '@/shared/ui/kbd'
import { ScrollArea } from '@/shared/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import { isMac } from '@/shared/lib/tiptap/tiptap-utils'
import { useMemberSearch } from '@/entities/workspace-member/model/use-member-search'
import { MentionNode } from '@/shared/lib/tiptap/comment-mention'
import '@/shared/ui/tiptap/tiptap-node/heading-node/heading-node.scss'
import '@/shared/ui/tiptap/tiptap-node/list-node/list-node.scss'

interface CommentComposerProps {
  readonly workspaceId: string
  readonly initialContent?: JSONContent
  readonly placeholder?: string
  readonly submitLabel?: string
  readonly disabled?: boolean
  readonly onSubmit: (content: JSONContent) => Promise<void>
  readonly onCancel?: () => void
}

/**
 * Compact rich-text editor for new comments, replies, and edits.
 * Submission is explicit; draft content is retained on request failure.
 */
export function CommentComposer({
  workspaceId,
  initialContent,
  placeholder = 'Write or type / for commands…',
  submitLabel = 'Comment',
  disabled = false,
  onSubmit,
  onCancel,
}: CommentComposerProps) {
  const [submitting, setSubmitting] = useState(false)
  const [hasContent, setHasContent] = useState(false)
  const [multiline, setMultiline] = useState(false)

  const searchMembers = useMemberSearch(workspaceId)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false },
      }),
      MentionNode,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
      SlashCommands.configure({ searchMembers }),
    ],
    content: initialContent ?? {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    },
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': submitLabel,
        'aria-placeholder': placeholder,
        'aria-multiline': 'true',
        class: 'min-h-6 text-sm leading-6 outline-none',
      },
    },
    onCreate: ({ editor }) => {
      setHasContent(Boolean(editor.getText().trim()))
    },
    onUpdate: ({ editor }) => {
      setHasContent(Boolean(editor.getText().trim()))
    },
  })

  useEffect(() => {
    if (!editor) return
    const element = editor.view.dom
    const observer = new ResizeObserver(([entry]) => {
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight)
      setMultiline(entry.contentRect.height > lineHeight + 1)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [editor])

  const submit = async () => {
    if (!editor || !hasContent || disabled || submitting) {
      return
    }

    setSubmitting(true)

    try {
      await onSubmit(editor.getJSON())

      if (!initialContent) {
        editor.commands.clearContent()
        setHasContent(false)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={submitLabel}
      className={cn(
        'flex min-w-0 items-center gap-2 border border-border bg-card py-1.5 pr-1.5 pl-4 shadow-sm transition-[box-shadow,border-color,border-radius] focus-within:border-ring/60 focus-within:shadow-md',
        multiline ? 'rounded-3xl' : 'rounded-full'
      )}
    >
      <ScrollArea
        type="auto"
        className="min-w-0 flex-1 **:data-[slot=scroll-area-viewport]:max-h-40 [&_[data-slot=scroll-area-viewport]>div]:block!"
        onKeyDownCapture={handleKeyDown}
      >
        <EditorContent
          editor={editor}
          className="[&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted-foreground [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:pl-3"
        />
      </ScrollArea>

      <div className="flex shrink-0 items-center gap-2 mt-auto">
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={submitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}

        {editor && (
          <KbdGroup className="hidden sm:inline-flex">
            <Kbd>{isMac() ? '⌘' : 'Ctrl'}</Kbd>
            <Kbd>Enter</Kbd>
          </KbdGroup>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="submit"
              size="icon-sm"
              className="rounded-full"
              aria-label={submitLabel}
              aria-keyshortcuts="Control+Enter Meta+Enter"
              disabled={!editor || !hasContent || disabled || submitting}
              isLoading={submitting}
            >
              <HugeiconsIcon
                icon={SentIcon}
                className="size-4"
                aria-hidden="true"
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{submitLabel}</TooltipContent>
        </Tooltip>
      </div>
    </form>
  )
}
