'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import type { Story } from '@/entities/story'

/** Opens a story in its owning team from either story browser. */
export function StoryLink({ story }: { story: Story }) {
  const { slug } = useParams<{ slug: string }>()
  return (
    <Link
      className="block w-full min-w-0 break-words rounded-sm font-medium leading-5 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      href={`/${encodeURIComponent(slug)}/teams/${encodeURIComponent(story.teamKey)}/stories/${encodeURIComponent(story.key)}`}
    >
      {story.title}
    </Link>
  )
}
