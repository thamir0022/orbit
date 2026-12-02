import { Extension } from '@tiptap/core'
import { ReactRenderer } from '@tiptap/react'
import { PluginKey } from '@tiptap/pm/state'
import { Suggestion, exitSuggestion } from '@tiptap/suggestion'
import {
  getSlashItems,
  type SearchMembers,
  type SlashItem,
} from './slash-items'
import { SlashMenuList, type SlashListHandle } from './slash-menu-list'

const key = new PluginKey('slashCommands')

export const SlashCommands = Extension.create<{
  searchMembers?: SearchMembers
}>({
  name: 'slashCommands',
  priority: 1100,
  addOptions() {
    return { searchMembers: undefined }
  },
  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      Suggestion<SlashItem, SlashItem['apply']>({
        editor,
        pluginKey: key,
        char: '/',
        allowSpaces: true,
        allow: ({ state }) =>
          editor.isEditable &&
          !state.selection.$from.parent.type.spec.code &&
          !editor.isActive('code'),
        items: ({ query }) =>
          getSlashItems(editor, query, this.options.searchMembers),
        command: ({ range, props: apply }) => {
          apply(editor.chain().focus().deleteRange(range)).run()
        },
        render: () => {
          let menu: ReactRenderer<SlashListHandle> | undefined
          let unmount: (() => void) | undefined
          const close = () => exitSuggestion(editor.view, key)
          const handleInputKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' || event.key === 'Tab') {
              event.preventDefault()
              close()
              editor.commands.focus()
            }
          }
          return {
            onStart(props) {
              menu = new ReactRenderer(SlashMenuList, {
                editor,
                props,
                className: 'z-50',
              })
              menu.element.addEventListener('keydown', handleInputKey)
              // Keep pointer and focus interactions within a modal editor's focus scope.
              editor.view.dom
                .closest('[role="dialog"]')
                ?.appendChild(menu.element)
              unmount = props.mount(menu.element)
            },
            onUpdate(props) {
              menu?.updateProps(props)
            },
            onKeyDown({ event }) {
              if (event.key === 'Tab') {
                close()
                return true
              }
              return menu?.ref?.onKeyDown(event) ?? false
            },
            onExit() {
              menu?.element.removeEventListener('keydown', handleInputKey)
              unmount?.()
              menu?.element.remove()
              menu?.destroy()
              menu = undefined
            },
          }
        },
      }),
    ]
  },
})
