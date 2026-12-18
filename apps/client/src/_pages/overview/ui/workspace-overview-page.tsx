'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BookOpen,
  CircleAlert,
  FolderKanban,
  Inbox,
  Layers3,
  Users,
} from 'lucide-react'
import { useUser } from '@/entities/user/model/user.store'
import {
  getWorkspaceOverview,
  type OverviewDays,
  type WorkspaceOverview,
} from '@/entities/workspace/api/get-workspace-overview.api'
import { useWorkspace } from '@/entities/workspace/model/workspace.store'
import { formatEnumLabel } from '@/shared/lib/format-enum-label'
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader } from '@/shared/ui/card'
import { Empty, EmptyDescription } from '@/shared/ui/empty'
import { Progress } from '@/shared/ui/progress'
import { SidebarTrigger } from '@/shared/ui/sidebar'
import { Skeleton } from '@/shared/ui/skeleton'
import { OverviewStoryCharts } from './overview-charts'
import { OverviewSetup } from './overview-setup'

const metrics = [
  { key: 'members', label: 'Active members', icon: Users },
  { key: 'projects', label: 'Active projects', icon: FolderKanban },
  { key: 'teams', label: 'Active teams', icon: Layers3 },
  { key: 'openStories', label: 'Open stories', icon: BookOpen },
] as const

const resources = [
  { key: 'projects', label: 'Projects' },
  { key: 'teams', label: 'Teams' },
  { key: 'members', label: 'Members' },
  { key: 'storageBytes', label: 'Storage' },
] as const

const numberFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })

/** Formats stored bytes and plan limits with the same binary units. */
function formatBytes(bytes: number) {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  let unit = 0
  let amount = bytes
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024
    unit++
  }
  return numberFormat.format(amount) + ' ' + units[unit]
}

type PanelProps = { data: WorkspaceOverview; base: string }

/** Links each issue to the affected work or plan. */
function NeedsAttention({ data, base }: PanelProps) {
  const { overdueStories, lateSprints, usage, limits } = data
  const issues: { label: string; href: string }[] = []
  if (overdueStories.count && overdueStories.first) {
    const { teamKey, key } = overdueStories.first
    issues.push({
      label:
        numberFormat.format(overdueStories.count) +
        (overdueStories.count === 1 ? ' overdue story' : ' overdue stories'),
      href:
        base +
        '/teams/' +
        encodeURIComponent(teamKey) +
        '/stories/' +
        encodeURIComponent(key),
    })
  }
  if (lateSprints.count && lateSprints.first) {
    issues.push({
      label:
        numberFormat.format(lateSprints.count) +
        (lateSprints.count === 1 ? ' late sprint' : ' late sprints'),
      href:
        base +
        '/teams/' +
        encodeURIComponent(lateSprints.first.teamKey) +
        '/sprints',
    })
  }
  if (usage && limits) {
    const reached = resources.filter(({ key }) => {
      const limit = limits[key]
      return limit !== null && usage[key] >= limit
    })
    if (reached.length) {
      issues.push({
        label:
          'Plan limit reached for ' +
          reached.map(({ label }) => label.toLowerCase()).join(', '),
        href: base + '/settings/billing',
      })
    }
  }

  if (!issues.length) return null
  return (
    <Card size="sm">
      <CardHeader>
        <h2 className="text-lg font-semibold">Needs attention</h2>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {issues.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex items-center gap-3 rounded-lg py-3 hover:underline"
              >
                <CircleAlert
                  aria-hidden
                  className="size-4 shrink-0 text-destructive"
                />
                {label}
                <ArrowRight aria-hidden className="ml-auto size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

/** Shows the plan's current usage in the units used to enforce each limit. */
function PlanUsage({ data: { usage, limits, planName }, base }: PanelProps) {
  return (
    <Card size="sm">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">Plan usage</h2>
          <Badge variant="secondary">{planName}</Badge>
        </div>
        <Button asChild size="sm" variant="ghost">
          <Link href={base + '/settings/billing'}>
            Billing <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardHeader>
      {usage && limits && (
        <CardContent>
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {resources.map(({ key, label }) => {
              const used = usage[key]
              const limit = limits[key]
              const format =
                key === 'storageBytes' ? formatBytes : numberFormat.format
              const cap = limit === null ? 'Unlimited' : format(limit)
              return (
                <div key={key} className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <dt className="font-medium">{label}</dt>
                    <dd className="text-xs text-muted-foreground tabular-nums">
                      {format(used)} / {cap}
                    </dd>
                  </div>
                  {limit !== null && (
                    <Progress
                      aria-label={label + ' usage'}
                      aria-valuetext={format(used) + ' of ' + cap}
                      value={
                        limit === 0 ? 100 : Math.min(100, (used / limit) * 100)
                      }
                      className="h-1.5"
                    />
                  )}
                </div>
              )
            })}
          </dl>
        </CardContent>
      )}
    </Card>
  )
}

/** Lists the first five projects and teams from the workspace summary. */
function ProjectAndTeamLists({ data, base }: PanelProps) {
  const lists = [
    {
      title: 'Projects',
      empty: 'No projects to show.',
      rows: data.projects.slice(0, 5).map((project) => ({
        ...project,
        href:
          base + '/projects/' + encodeURIComponent(project.key) + '/overview',
        detail: formatEnumLabel(project.status),
        overdue: project.overdueStories,
      })),
    },
    {
      title: 'Active teams',
      empty: 'No active teams to show.',
      rows: data.teams.slice(0, 5).map((team) => ({
        ...team,
        href: base + '/teams/' + encodeURIComponent(team.key),
        detail: '',
        overdue: 0,
      })),
    },
  ]

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {lists.map(({ title, empty, rows }) => (
        <Card key={title} size="sm" className="min-w-0">
          <CardHeader className="flex min-h-8 items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{title}</h2>
            {title === 'Projects' && (
              <Button asChild size="sm" variant="ghost">
                <Link href={base + '/projects'} aria-label="View all projects">
                  View all <ArrowRight aria-hidden />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {rows.length ? (
              <ul className="divide-y">
                {rows.map((row) => (
                  <li key={row.key}>
                    <Link
                      href={row.href}
                      className="group flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg py-2.5"
                    >
                      <div className="min-w-0 grow basis-40">
                        <div className="truncate font-medium group-hover:underline">
                          {row.name}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {row.key}
                          {row.detail && ' · ' + row.detail}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-2 text-xs tabular-nums">
                        <span>
                          {numberFormat.format(row.openStories)} open{' '}
                          <span className="sr-only">stories</span>
                        </span>
                        {row.overdue > 0 && (
                          <span className="text-destructive">
                            {numberFormat.format(row.overdue)} overdue
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty className="border p-5">
                <EmptyDescription>{empty}</EmptyDescription>
              </Empty>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/** Loads a workspace- and actor-scoped overview for the selected activity window. */
export function WorkspaceOverviewPage({ slug }: { slug: string }) {
  const workspace = useWorkspace()
  const actorId = useUser()?.id
  const workspaceId = workspace?.slug === slug ? workspace.id : undefined
  const [days, setDays] = useState<OverviewDays>(30)
  const base = '/' + encodeURIComponent(slug)
  const overview = useQuery({
    queryKey: ['workspace-overview', workspaceId, actorId, days],
    enabled: Boolean(workspaceId && actorId),
    queryFn: ({ signal }) => getWorkspaceOverview(workspaceId!, days, signal),
    placeholderData: (previous, query) =>
      query?.queryKey[1] === workspaceId && query?.queryKey[2] === actorId
        ? previous
        : undefined,
  })
  const data =
    overview.data?.workspaceId === workspaceId ? overview.data : undefined

  return (
    <main className="h-full min-h-0 w-full min-w-0 overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-5 px-1 py-3 sm:px-5 sm:py-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="md:hidden" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="break-words">
                  {workspaceId && workspace?.name}
                </span>
                {data && <Badge variant="secondary">{data.planName}</Badge>}
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                Workspace overview
              </h1>
            </div>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href={base + '/inbox'}>
              <Inbox aria-hidden /> Inbox
            </Link>
          </Button>
        </header>
        {workspace && workspace.slug !== slug ? (
          <Alert>
            <AlertTitle>
              Switch to this workspace to view its overview.
            </AlertTitle>
          </Alert>
        ) : overview.isPending ? (
          <div role="status" className="space-y-4">
            <span className="sr-only">Loading workspace overview</span>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {metrics.map(({ key }) => (
                <Skeleton key={key} className="h-24" />
              ))}
            </div>
            <Skeleton className="h-44" />
          </div>
        ) : overview.isError || !data ? (
          <Alert>
            <AlertTitle>Couldn’t load this workspace overview</AlertTitle>
            <AlertDescription>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void overview.refetch()}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <OverviewSetup setup={data.setup} slug={slug} />
            <section
              aria-label="Workspace totals"
              className="grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
              {metrics.map(({ key, label, icon: Icon }) => (
                <Card key={key} size="sm">
                  <CardContent>
                    <div className="mb-3 flex items-center justify-between gap-1 text-muted-foreground">
                      <span className="text-xs font-medium sm:text-sm">
                        {label}
                      </span>
                      <Icon aria-hidden className="size-4 shrink-0" />
                    </div>
                    <p className="text-3xl font-semibold tracking-tight tabular-nums">
                      {numberFormat.format(data.counts[key])}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </section>
            <NeedsAttention data={data} base={base} />
            <div aria-busy={overview.isPlaceholderData}>
              {overview.isPlaceholderData && (
                <p role="status" className="sr-only">
                  Updating story activity
                </p>
              )}
              <OverviewStoryCharts
                activity={data.activity}
                statusCounts={data.statusCounts}
                days={days}
                onDaysChange={setDays}
              />
            </div>
            <ProjectAndTeamLists data={data} base={base} />
            <PlanUsage data={data} base={base} />
          </>
        )}
      </div>
    </main>
  )
}
