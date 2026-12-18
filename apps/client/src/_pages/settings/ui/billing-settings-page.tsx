'use client'

import { useQuery } from '@tanstack/react-query'
import { getWorkspaceBilling } from '@/entities/subscription/api/get-workspace-billing'
import { useWorkspace } from '@/entities/workspace/model/workspace.store'
import { Button } from '@/shared/ui/button'
import { Badge } from '@/shared/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { Skeleton } from '@/shared/ui/skeleton'

/** Shows the workspace's effective plan and the published upgrade options. */
export function BillingSettingsPage({ slug }: { slug: string }) {
  const workspace = useWorkspace()
  const billing = useQuery({
    queryKey: ['workspace-billing', workspace?.id],
    enabled: !!workspace && workspace.slug === slug,
    queryFn: ({ signal }) => getWorkspaceBilling(workspace!.id, signal),
  })

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Billing</h1>
      {workspace && workspace.slug !== slug ? (
        <p role="alert">Switch to this workspace to view billing.</p>
      ) : billing.isPending ? (
        <div role="status">
          <span className="sr-only">Loading plans</span>
          <Skeleton className="h-28 w-full" />
        </div>
      ) : billing.isError ? (
        <div role="alert" className="space-y-2">
          <p>{billing.error.message}</p>
          <Button variant="outline" onClick={() => void billing.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <section aria-labelledby="current-plan">
            <h2 id="current-plan" className="mb-2 text-lg font-semibold">
              Current plan
            </h2>
            <Card>
              <CardHeader>
                <CardTitle>{billing.data.currentPlan.name}</CardTitle>
                {billing.data.currentPlan.description && (
                  <p className="text-sm text-muted-foreground">
                    {billing.data.currentPlan.description}
                  </p>
                )}
              </CardHeader>
            </Card>
          </section>
          <section aria-labelledby="available-plans" className="space-y-3">
            <h2 id="available-plans" className="text-lg font-semibold">
              Available plans
            </h2>
            <p className="text-sm text-muted-foreground">
              Online upgrades are coming soon.
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {billing.data.availablePlans.map((plan) => {
                const price = new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: plan.currency,
                  minimumFractionDigits: 0,
                })
                return (
                  <li key={plan.id}>
                    <Card className="h-full">
                      <CardHeader>
                        <CardTitle className="flex flex-wrap items-center gap-2">
                          {plan.name}
                          {plan.id === billing.data.currentPlan.id && (
                            <Badge variant="secondary">Current</Badge>
                          )}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-sm">
                        {plan.description && <p>{plan.description}</p>}
                        <p>{price.format(plan.monthlyPrice / 100)} / month</p>
                        <p className="text-muted-foreground">
                          {price.format(plan.annualPrice / 100)} / year
                        </p>
                        {plan.isUpgrade && (
                          <Button
                            disabled
                            size="sm"
                            aria-label={`Upgrade to ${plan.name}`}
                          >
                            Upgrade
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  )
}
