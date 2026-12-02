import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import type { SuggestionProps } from '@tiptap/suggestion'
import type {} from '@tiptap/extension-youtube'
import { ScrollArea } from '@/shared/ui/scroll-area'
import { Card, CardGroupLabel } from '../../tiptap-ui-primitive/card'
import { Button } from '../../tiptap-ui-primitive/button'
import type { SlashItem } from './slash-items'

export type SlashListProps = SuggestionProps<SlashItem, SlashItem['apply']>
export interface SlashListHandle {
  onKeyDown: (event: KeyboardEvent) => boolean
}

function youtubeUrl(input: string) {
  try {
    const url = new URL(input)
    if (!['https:', 'http:'].includes(url.protocol)) return null
    const host = url.hostname.replace(/^(www\.|m\.)/, '')
    const parts = url.pathname.split('/')
    const id =
      host === 'youtu.be'
        ? parts[1]
        : host === 'youtube.com'
          ? parts[1] === 'watch'
            ? url.searchParams.get('v')
            : ['embed', 'shorts', 'live'].includes(parts[1])
              ? parts[2]
              : null
          : null
    return id && /^[\w-]{11}$/.test(id)
      ? 'https://www.youtube.com/watch?v=' + id
      : null
  } catch {
    return null
  }
}

export const SlashMenuList = forwardRef<SlashListHandle, SlashListProps>(
  function SlashMenuList({ editor, query, items, command, loading }, ref) {
    const [selected, setSelected] = useState(0)
    const [lastQuery, setLastQuery] = useState(query)
    if (query !== lastQuery) {
      setLastQuery(query)
      setSelected(0)
    }
    const listId = useId()
    const list = useRef<HTMLDivElement>(null)
    const active = Math.min(selected, items.length - 1)
    const video = query === 'youtube ' && Boolean(editor.schema.nodes.youtube)
    useEffect(() => {
      if (video) return
      const input = editor.view.dom
      input.setAttribute('aria-controls', listId)
      if (active >= 0)
        input.setAttribute('aria-activedescendant', listId + '-' + active)
      list.current
        ?.querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: 'nearest' })
      return () => {
        input.removeAttribute('aria-controls')
        input.removeAttribute('aria-activedescendant')
      }
    }, [editor, listId, active, query, video])
    useImperativeHandle(ref, () => ({
      onKeyDown(event) {
        if (
          event.isComposing ||
          event.ctrlKey ||
          event.metaKey ||
          !items.length ||
          video
        )
          return false
        if (event.key === 'Enter') {
          command(items[active].apply)
          return true
        }
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return false
        setSelected(
          (active + (event.key === 'ArrowUp' ? -1 : 1) + items.length) %
            items.length
        )
        return true
      },
    }))
    return (
      <Card className="w-64 max-w-[calc(100vw-1rem)]">
        {video ? (
          <VideoInput
            insert={(src) => command((chain) => chain.setYoutubeVideo({ src }))}
          />
        ) : (
          <ScrollArea className="w-full [&_[data-slot=scroll-area-viewport]]:max-h-[min(19rem,45dvh)] [&_[data-slot=scroll-area-viewport]]:overscroll-contain">
            <div
              ref={list}
              id={listId}
              role="listbox"
              aria-label="Slash commands"
              aria-busy={loading}
              className="p-1.5"
            >
              {items.map((item, index) => {
                const Icon = item.icon
                return (
                  <div key={index}>
                    {items[index - 1]?.group !== item.group && (
                      <CardGroupLabel>{item.group}</CardGroupLabel>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      role="option"
                      tabIndex={-1}
                      id={listId + '-' + index}
                      aria-selected={index === active}
                      data-active-state={index === active ? 'on' : 'off'}
                      className="w-full !justify-start"
                      onMouseDown={(event) => event.preventDefault()}
                      onPointerMove={() => setSelected(index)}
                      onClick={() => command(item.apply)}
                    >
                      {typeof Icon === 'string' ? (
                        <span aria-hidden="true">{Icon}</span>
                      ) : (
                        <Icon className="tiptap-button-icon" />
                      )}
                      <span className="truncate">{item.title}</span>
                    </Button>
                  </div>
                )
              })}
              {!items.length && (
                <p
                  role="status"
                  className="px-2 py-2 text-xs text-muted-foreground"
                >
                  {loading
                    ? 'Loading…'
                    : query.startsWith('mention ')
                      ? 'No matching members.'
                      : 'No matching commands.'}
                </p>
              )}
            </div>
          </ScrollArea>
        )}
      </Card>
    )
  }
)

function VideoInput({ insert }: { insert: (src: string) => void }) {
  const [value, setValue] = useState('')
  const src = youtubeUrl(value.trim())
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [])
  return (
    <div className="w-full space-y-2 p-3">
      <label className="block text-xs font-medium">
        YouTube URL
        <input
          ref={input}
          type="url"
          className="mt-1 w-full rounded-md border p-2"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a video link"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (src) insert(src)
            }
          }}
        />
      </label>
      <Button type="button" disabled={!src} onClick={() => src && insert(src)}>
        Embed video
      </Button>
    </div>
  )
}
