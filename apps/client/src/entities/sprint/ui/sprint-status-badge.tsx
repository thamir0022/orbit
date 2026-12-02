import { Badge } from '@/shared/ui/badge'
import { cn } from '@/shared/lib/utils'
import type { SprintStatus } from '../model/sprint.types'

export const sprintStatusLabels: Record<SprintStatus, string> = {
  planned: 'Planned',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

/** Consistent lifecycle labels across sprint cards and rows. */
export function SprintStatusBadge({
  status,
}: {
  readonly status: SprintStatus
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1.5 font-normal',
        status === 'active' && 'border-primary/20 bg-primary/5 text-primary'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 rounded-full bg-muted-foreground',
          status === 'active' && 'bg-primary',
          status === 'completed' && 'bg-emerald-500'
        )}
      />
      {sprintStatusLabels[status]}
    </Badge>
  )
}
