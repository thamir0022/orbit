'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import { TaskItem, TaskList } from '@tiptap/extension-list'

import { useMemberSearch } from '@/entities/workspace-member/model/use-member-search'
import { MentionNode } from '@/shared/lib/tiptap/comment-mention'
import { SlashCommands } from '@/shared/ui/tiptap/tiptap-ui/slash-dropdown-menu'
import '@/shared/ui/tiptap/tiptap-node/heading-node/heading-node.scss'
import '@/shared/ui/tiptap/tiptap-node/list-node/list-node.scss'
import { Button } from '@/shared/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleHeadingButton,
} from '@/shared/ui/collapsible'
import { FieldError } from '@/shared/ui/field'
import { descriptionText } from '../model/project-description'

const emptyDescription: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
}

interface ProjectDescriptionEditorProps {
  workspaceId: string
  value?: JSONContent
  onChange?: (content: JSONContent) => void
  onSave?: (content: JSONContent) => Promise<void>
}

export function ProjectDescriptionEditor({
  workspaceId,
  value = emptyDescription,
  onChange,
  onSave,
}: ProjectDescriptionEditorProps) {
  const labelId = useId()
  const searchMembers = useMemberSearch(workspaceId)
  const [tooLong, setTooLong] = useState(false)
  const [saveError, setSaveError] = useState('')
  const saved = useRef(JSON.stringify(value))
  const pending = useRef(Promise.resolve())

  function save(content: JSONContent) {
    if (!onSave || descriptionText(content).length > 1000) return
    const snapshot = JSON.stringify(content)
    pending.current = pending.current.then(async () => {
      if (snapshot === saved.current) {
        setSaveError('')
        return
      }
      try {
        await onSave(content)
        saved.current = snapshot
        setSaveError('')
      } catch (error) {
        setSaveError(
          error instanceof Error ? error.message : 'Could not save description.'
        )
      }
    })
  }

  const editor = useEditor({
    immediatelyRender: false,
    content: value,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      MentionNode,
      Placeholder.configure({
        placeholder: 'Describe the project or type / for commands…',
      }),
      SlashCommands.configure({ searchMembers }),
    ],
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': 'Project description',
        'aria-multiline': 'true',
        class:
          'min-h-20 px-3 py-2 text-sm leading-6 outline-none [&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted-foreground [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2 [&_a]:underline',
      },
    },
    onUpdate: ({ editor }) => {
      const content = editor.getJSON()
      setTooLong(descriptionText(content).length > 1000)
      onChange?.(content)
    },
    onBlur: ({ editor }) => save(editor.getJSON()),
  })

  useEffect(() => {
    if (!editor) return
    const next = JSON.stringify(value)
    const current = JSON.stringify(editor.getJSON())
    if (current === saved.current && next !== current) {
      editor.commands.setContent(value, { emitUpdate: false })
    }
    if (current === saved.current || current === next) saved.current = next
  }, [editor, value])

  return (
    <Collapsible defaultOpen>
      <h2>
        <CollapsibleHeadingButton>
          <span id={labelId}>Description</span>
        </CollapsibleHeadingButton>
      </h2>
      <CollapsibleContent
        forceMount
        aria-labelledby={labelId}
        className="mt-2 space-y-2 data-[state=closed]:hidden"
      >
        <EditorContent editor={editor} className="rounded-md bg-card" />
      </CollapsibleContent>
      {tooLong && (
        <FieldError>
          Project description must be at most 1000 characters.
        </FieldError>
      )}
      {saveError && (
        <div
          role="alert"
          className="flex items-center gap-2 text-sm text-destructive"
        >
          {saveError}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => editor && save(editor.getJSON())}
          >
            Retry
          </Button>
        </div>
      )}
    </Collapsible>
  )
}
