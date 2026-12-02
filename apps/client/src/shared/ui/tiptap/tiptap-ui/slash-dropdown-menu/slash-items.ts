import type { ChainedCommands, Editor } from '@tiptap/core'
import {
  AtSign,
  Bold,
  Code,
  CodeXml,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Smile,
  Strikethrough,
  Type,
  Video,
  type LucideIcon,
} from 'lucide-react'

export interface SlashItem {
  title: string
  group: string
  icon: LucideIcon | string
  apply: (chain: ChainedCommands) => ChainedCommands
  aliases?: string
}

export type SearchMembers = (query: string) => Promise<
  readonly {
    userId: string
    displayName: string
  }[]
>

export async function getSlashItems(
  editor: Editor,
  query: string,
  searchMembers?: SearchMembers
): Promise<SlashItem[]> {
  const { nodes } = editor.schema
  if (query.startsWith('mention ') && searchMembers && nodes.mention) {
    const members = await searchMembers(query.slice(8).trim())
    return members.map(({ userId, displayName }) => ({
      group: 'Workspace members',
      title: displayName,
      icon: AtSign,
      apply: (chain) =>
        chain.insertContent([
          { type: 'mention', attrs: { id: userId, label: displayName } },
          { type: 'text', text: ' ' },
        ]),
    }))
  }
  if (query.startsWith('emoji ')) {
    const { emojis } = await import('@tiptap/extension-emoji')
    const term = query.slice(6).trim().toLowerCase()
    return emojis
      .filter(
        (e) =>
          e.emoji &&
          [e.name, ...e.shortcodes, ...e.tags].some((s) =>
            s.toLowerCase().includes(term)
          )
      )
      .slice(0, 60)
      .map((e) => ({
        group: 'Emoji',
        title: e.name.replaceAll('_', ' '),
        icon: e.emoji!,
        apply: (chain) => chain.insertContent(e.emoji!),
      }))
  }
  const items: SlashItem[] = [
    {
      group: 'Text',
      title: 'Paragraph',
      aliases: 'text normal',
      icon: Type,
      apply: (c) => c.setParagraph(),
    },
    {
      group: 'Text',
      title: 'Heading 1',
      aliases: 'h1 title',
      icon: Heading1,
      apply: (c) => c.setHeading({ level: 1 }),
    },
    {
      group: 'Text',
      title: 'Heading 2',
      aliases: 'h2',
      icon: Heading2,
      apply: (c) => c.setHeading({ level: 2 }),
    },
    {
      group: 'Text',
      title: 'Heading 3',
      aliases: 'h3',
      icon: Heading3,
      apply: (c) => c.setHeading({ level: 3 }),
    },
    {
      group: 'Lists',
      title: 'Bullet list',
      aliases: 'unordered',
      icon: List,
      apply: (c) => c.toggleBulletList(),
    },
    {
      group: 'Lists',
      title: 'Numbered list',
      aliases: 'ordered',
      icon: ListOrdered,
      apply: (c) => c.toggleOrderedList(),
    },
    {
      group: 'Lists',
      title: 'Task list',
      aliases: 'todo checklist',
      icon: ListChecks,
      apply: (c) => c.toggleTaskList(),
    },
    {
      group: 'Blocks',
      title: 'Quote',
      aliases: 'blockquote',
      icon: Quote,
      apply: (c) => c.toggleBlockquote(),
    },
    {
      group: 'Blocks',
      title: 'Code block',
      icon: CodeXml,
      apply: (c) => c.toggleCodeBlock(),
    },
    {
      group: 'Blocks',
      title: 'Divider',
      aliases: 'separator horizontal rule',
      icon: Minus,
      apply: (c) => c.setHorizontalRule(),
    },
    {
      group: 'Formatting',
      title: 'Bold',
      icon: Bold,
      apply: (c) => c.toggleBold(),
    },
    {
      group: 'Formatting',
      title: 'Italic',
      icon: Italic,
      apply: (c) => c.toggleItalic(),
    },
    {
      group: 'Formatting',
      title: 'Strikethrough',
      icon: Strikethrough,
      apply: (c) => c.toggleStrike(),
    },
    {
      group: 'Formatting',
      title: 'Inline code',
      icon: Code,
      apply: (c) => c.toggleCode(),
    },
    {
      group: 'Insert',
      title: 'Emoji',
      aliases: 'smiley',
      icon: Smile,
      apply: (c) => c.insertContent('/emoji '),
    },
  ]
  if (searchMembers && nodes.mention)
    items.push({
      group: 'Insert',
      title: 'Mention',
      aliases: 'person member',
      icon: AtSign,
      apply: (c) => c.insertContent('/mention '),
    })
  if (nodes.imageUpload)
    items.push({
      group: 'Insert',
      title: 'Upload image',
      aliases: 'photo picture',
      icon: ImagePlus,
      apply: (c) => c.setImageUploadNode(),
    })
  if (nodes.youtube)
    items.push({
      group: 'Insert',
      title: 'YouTube video',
      aliases: 'embed',
      icon: Video,
      apply: (c) => c.insertContent('/youtube '),
    })
  const term = query.trim().toLowerCase()
  return items.filter((item) =>
    (item.title + ' ' + (item.aliases ?? '')).toLowerCase().includes(term)
  )
}
