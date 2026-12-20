import { Skeleton } from '@/shared/ui/skeleton'
/** Mirrors the results area while the first page is loading. */
export function ProjectSkeleton() {
  return (
    <div role="status" className="space-y-2 rounded-lg border p-3">
      <span className="sr-only">Loading projects</span>
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="flex items-center gap-3 py-2"
        >
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="ml-auto hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  )
}
