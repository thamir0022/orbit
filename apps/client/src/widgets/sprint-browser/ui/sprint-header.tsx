'use client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { useTeamRoute } from '@/widgets/team-route'
import { TeamPicker } from '@/entities/team/ui/team-picker'

export function SprintHeader() {
  const route = useTeamRoute()
  const router = useRouter()
  return (
    <header className="flex min-w-0 flex-wrap items-center gap-2 border-b px-4 py-5 sm:px-8">
      <TeamPicker
        teamKey={route.teamKey}
        teamName={route.team?.name ?? route.teamKey}
        onTeamChange={(team) => {
          if (team && team.key !== route.teamKey)
            router.push(`/${route.workspaceSlug}/teams/${team.key}/sprints`)
        }}
      />
      <ChevronRight
        className="size-4 text-muted-foreground"
        aria-hidden="true"
      />
      <h1 className="text-xl">
        <Link href={`/${route.workspaceSlug}/teams/${route.teamKey}/sprints`}>
          Sprints
        </Link>
      </h1>
    </header>
  )
}
