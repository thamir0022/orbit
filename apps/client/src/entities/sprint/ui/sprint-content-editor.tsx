'use client'

import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { sprintContentExtensions } from '../model/sprint-content'
import { Placeholder } from '@tiptap/extensions'
import { SlashCommands } from '@/shared/ui/tiptap/tiptap-ui/slash-dropdown-menu'
import type { JSONContent } from '@/shared/lib/tiptap'

const emptyDocument: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
}
const extensions = [
  ...sprintContentExtensions,
  Placeholder.configure({ placeholder: 'Type / for commands' }),
  SlashCommands,
]

export function SprintContentEditor({
  id,
  label,
  value,
  onChange,
  onBlur,
  disabled = false,
  invalid = false,
}: {
  id: string
  label: string
  value: JSONContent | null
  onChange: (value: JSONContent | null) => void
  onBlur?: () => void
  disabled?: boolean
  invalid?: boolean
}) {
  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    content: value ?? emptyDocument,
    editable: !disabled,
    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        'aria-readonly': String(disabled),
        'aria-invalid': String(invalid),
        ...(invalid ? { 'aria-describedby': id + '-error' } : {}),
        class:
          'min-h-16 min-w-0 max-h-52 overflow-y-auto break-words rounded-md border border-input px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:pl-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-2 [&_[data-type=taskList]]:list-none [&_[data-type=taskList]]:pl-0 [&_[data-type=taskItem]]:flex [&_[data-type=taskItem]]:gap-2 [&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted-foreground [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]',
      },
    },
    onUpdate: ({ editor }) => {
      // An empty heading or list still carries the format of the next keystroke.
      const cleared = editor.state.doc.eq(
        editor.schema.nodeFromJSON(emptyDocument)
      )
      onChange(cleared ? null : editor.getJSON())
    },
    onBlur: () => onBlur?.(),
  })

  useEffect(() => {
    if (!editor) return
    editor.setEditable(!disabled, false)
  }, [editor, disabled])

  useEffect(() => {
    if (!editor) return
    const next = value ?? emptyDocument
    if (!editor.state.doc.eq(editor.schema.nodeFromJSON(next))) {
      editor.commands.setContent(next, { emitUpdate: false })
    }
  }, [editor, value])

  return <EditorContent editor={editor} />
}
